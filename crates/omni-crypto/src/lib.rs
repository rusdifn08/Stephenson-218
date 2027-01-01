use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::Argon2;
use omni_core::{sha256_file, OmniError};
use qrcode::render::svg;
use qrcode::QrCode;
use rand::rngs::OsRng;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::path::Path;

const VAULT_MAGIC: &[u8; 5] = b"OMFG1";
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;
const HEADER_LEN: usize = VAULT_MAGIC.len() + SALT_LEN + NONCE_LEN;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultResult {
    pub input_path: String,
    pub output_path: String,
    pub input_bytes: u64,
    pub output_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HashVerifyResult {
    pub path: String,
    pub size_bytes: u64,
    pub sha256: String,
    pub matches: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PasswordOptions {
    pub length: usize,
    pub uppercase: bool,
    pub lowercase: bool,
    pub digits: bool,
    pub symbols: bool,
}

fn derive_key(passphrase: &str, salt: &[u8; SALT_LEN]) -> Result<[u8; 32], OmniError> {
    let mut key = [0u8; 32];
    Argon2::default()
        .hash_password_into(passphrase.as_bytes(), salt, &mut key)
        .map_err(|e| OmniError::Processing {
            message: format!("Argon2id key derivation failed: {e}"),
        })?;
    Ok(key)
}

/// Encrypts a local file into an authenticated `.omfg` vault (OMFG1 + Argon2id + AES-256-GCM).
pub fn encrypt_file(input: &Path, output: &Path, passphrase: &str) -> Result<VaultResult, OmniError> {
    if passphrase.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "Passphrase cannot be empty".into(),
        });
    }
    let plaintext = std::fs::read(input).map_err(|e| OmniError::Io {
        message: format!("Failed to read '{}': {e}", input.display()),
    })?;

    let mut salt = [0u8; SALT_LEN];
    let mut nonce_bytes = [0u8; NONCE_LEN];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce_bytes);

    let key = derive_key(passphrase, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| OmniError::Processing {
        message: format!("AES-256-GCM init failed: {e}"),
    })?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce_bytes), plaintext.as_ref())
        .map_err(|e| OmniError::Processing {
            message: format!("Encryption failed: {e}"),
        })?;

    let mut out = Vec::with_capacity(HEADER_LEN + ciphertext.len());
    out.extend_from_slice(VAULT_MAGIC);
    out.extend_from_slice(&salt);
    out.extend_from_slice(&nonce_bytes);
    out.extend_from_slice(&ciphertext);

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(output, &out)?;

    Ok(VaultResult {
        input_path: input.display().to_string(),
        output_path: output.display().to_string(),
        input_bytes: plaintext.len() as u64,
        output_bytes: out.len() as u64,
    })
}

/// Decrypts an `.omfg` vault file; rejects wrong passphrases or tampered bytes.
pub fn decrypt_file(input: &Path, output: &Path, passphrase: &str) -> Result<VaultResult, OmniError> {
    if passphrase.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "Passphrase cannot be empty".into(),
        });
    }
    let data = std::fs::read(input).map_err(|e| OmniError::Io {
        message: format!("Failed to read '{}': {e}", input.display()),
    })?;

    if data.len() < HEADER_LEN + 16 || &data[..VAULT_MAGIC.len()] != VAULT_MAGIC {
        return Err(OmniError::InvalidInput {
            message: "File is not a valid OmniForge (.omfg) encrypted vault".into(),
        });
    }

    let mut salt = [0u8; SALT_LEN];
    let mut nonce_bytes = [0u8; NONCE_LEN];
    salt.copy_from_slice(&data[VAULT_MAGIC.len()..VAULT_MAGIC.len() + SALT_LEN]);
    nonce_bytes.copy_from_slice(&data[VAULT_MAGIC.len() + SALT_LEN..HEADER_LEN]);
    let ciphertext = &data[HEADER_LEN..];

    let key = derive_key(passphrase, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| OmniError::Processing {
        message: format!("AES-256-GCM init failed: {e}"),
    })?;
    let plaintext = cipher
        .decrypt(Nonce::from_slice(&nonce_bytes), ciphertext)
        .map_err(|_| OmniError::PermissionDenied {
            resource: "Invalid passphrase or corrupted vault file".into(),
        })?;

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(output, &plaintext)?;

    Ok(VaultResult {
        input_path: input.display().to_string(),
        output_path: output.display().to_string(),
        input_bytes: data.len() as u64,
        output_bytes: plaintext.len() as u64,
    })
}

pub fn hash_and_verify_file(
    path: &Path,
    expected_sha256: Option<&str>,
) -> Result<HashVerifyResult, OmniError> {
    let meta = std::fs::metadata(path).map_err(|_| OmniError::NotFound {
        item: path.display().to_string(),
    })?;
    let sha256 = sha256_file(path)?;
    let matches = expected_sha256
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .map(|exp| exp == sha256);
    Ok(HashVerifyResult {
        path: path.display().to_string(),
        size_bytes: meta.len(),
        sha256,
        matches,
    })
}

pub fn generate_password(opts: &PasswordOptions) -> Result<String, OmniError> {
    let length = opts.length.clamp(6, 128);
    let mut alphabet = String::new();
    if opts.uppercase {
        alphabet.push_str("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    }
    if opts.lowercase {
        alphabet.push_str("abcdefghijklmnopqrstuvwxyz");
    }
    if opts.digits {
        alphabet.push_str("0123456789");
    }
    if opts.symbols {
        alphabet.push_str("!@#$%^&*()-_=+[]{}.,:?");
    }
    if alphabet.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "Enable at least one character set".into(),
        });
    }
    let chars: Vec<char> = alphabet.chars().collect();
    let mut pwd = String::with_capacity(length);
    for _ in 0..length {
        let idx = (OsRng.next_u32() as usize) % chars.len();
        pwd.push(chars[idx]);
    }
    Ok(pwd)
}

pub fn generate_qr_svg(content: &str) -> Result<String, OmniError> {
    let trimmed = content.trim();
    if trimmed.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "QR content cannot be empty".into(),
        });
    }
    if trimmed.len() > 2048 {
        return Err(OmniError::InvalidInput {
            message: "QR content exceeds 2048 bytes".into(),
        });
    }
    let code = QrCode::new(trimmed.as_bytes()).map_err(|e| OmniError::Processing {
        message: format!("QR encoding failed: {e}"),
    })?;
    Ok(code
        .render()
        .min_dimensions(240, 240)
        .dark_color(svg::Color("#111827"))
        .light_color(svg::Color("#ffffff"))
        .build())
}

pub fn save_qr_svg(content: &str, output_path: &Path) -> Result<u64, OmniError> {
    let svg = generate_qr_svg(content)?;
    if let Some(parent) = output_path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(output_path, svg.as_bytes())?;
    Ok(svg.len() as u64)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_vault_roundtrip_wrong_password_and_tamper() {
        let dir = std::env::temp_dir().join(format!("omniforge-vault-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let src = dir.join("secret.txt");
        let enc = dir.join("secret.omfg");
        let dec = dir.join("secret.dec.txt");
        let payload = b"Top secret local-first OmniForge payload 2027!";
        std::fs::write(&src, payload).unwrap();

        encrypt_file(&src, &enc, "correct-horse-battery").unwrap();
        let enc_bytes = std::fs::read(&enc).unwrap();
        assert!(enc_bytes.starts_with(VAULT_MAGIC));
        assert_ne!(&enc_bytes[HEADER_LEN..], payload);

        // Wrong passphrase must fail
        assert!(decrypt_file(&enc, &dec, "wrong-password").is_err());

        // Right passphrase must match byte-for-byte
        decrypt_file(&enc, &dec, "correct-horse-battery").unwrap();
        assert_eq!(std::fs::read(&dec).unwrap(), payload);

        // Flip 1 byte in ciphertext -> authentication tag must reject
        let mut tampered = enc_bytes.clone();
        let last = tampered.len() - 1;
        tampered[last] ^= 0x01;
        let enc_bad = dir.join("bad.omfg");
        std::fs::write(&enc_bad, tampered).unwrap();
        assert!(decrypt_file(&enc_bad, &dec, "correct-horse-battery").is_err());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_hash_verify_file() {
        let dir = std::env::temp_dir().join(format!("omniforge-hash-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let f = dir.join("data.bin");
        std::fs::write(&f, b"hello").unwrap();

        let ok = hash_and_verify_file(
            &f,
            Some("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"),
        )
        .unwrap();
        assert_eq!(ok.matches, Some(true));

        let bad = hash_and_verify_file(&f, Some("0000")).unwrap();
        assert_eq!(bad.matches, Some(false));

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_generate_password() {
        let pwd = generate_password(&PasswordOptions {
            length: 24,
            uppercase: true,
            lowercase: true,
            digits: true,
            symbols: false,
        })
        .unwrap();
        assert_eq!(pwd.len(), 24);
        assert!(pwd.chars().all(|c| c.is_ascii_alphanumeric()));
    }

    #[test]
    fn test_generate_qr_svg() {
        let svg = generate_qr_svg("https://github.com/rusdifn08/Stephenson-218").unwrap();
        assert!(svg.contains("<svg"));
        assert!(svg.contains("</svg>"));
    }
}
