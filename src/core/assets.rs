use std::collections::HashMap;
use std::path::{Path, PathBuf};

use anyhow::Result;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AssetKind {
    CharacterProfile,
    Model3D,
    Texture,
    Sfx,
    Background,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssetEntry {
    pub id: String,
    pub kind: AssetKind,
    pub path: String,
    #[serde(default)]
    pub license: String,
    #[serde(default)]
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AssetManifest {
    pub version: u32,
    pub assets: Vec<AssetEntry>,
}

#[derive(Debug, Default)]
pub struct AssetValidationReport {
    pub valid_count: usize,
    pub missing_ids: Vec<String>,
}

impl AssetManifest {
    pub fn load_or_default(path: &Path) -> Result<Self> {
        if !path.exists() {
            return Ok(Self {
                version: 1,
                assets: Vec::new(),
            });
        }
        let raw = std::fs::read_to_string(path)?;
        Ok(serde_json::from_str(&raw)?)
    }

    pub fn index(&self) -> HashMap<&str, &AssetEntry> {
        self.assets.iter().map(|a| (a.id.as_str(), a)).collect()
    }

    /// Validates all registered assets exist on disk without crashing on missing files.
    pub fn validate(&self, root_dir: &Path) -> AssetValidationReport {
        let mut report = AssetValidationReport::default();
        for entry in &self.assets {
            let full: PathBuf = root_dir.join(&entry.path);
            if full.exists() {
                report.valid_count += 1;
            } else {
                report.missing_ids.push(entry.id.clone());
            }
        }
        report
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_existing_and_missing_assets_gracefully() {
        let manifest = AssetManifest {
            version: 1,
            assets: vec![
                AssetEntry {
                    id: "cargo_toml".into(),
                    kind: AssetKind::CharacterProfile,
                    path: "Cargo.toml".into(),
                    license: "MIT".into(),
                    source: "local".into(),
                },
                AssetEntry {
                    id: "missing_prop".into(),
                    kind: AssetKind::Model3D,
                    path: "assets/does_not_exist.gltf".into(),
                    license: "CC0".into(),
                    source: "local".into(),
                },
            ],
        };
        let report = manifest.validate(Path::new("."));
        assert_eq!(report.valid_count, 1);
        assert_eq!(report.missing_ids, vec!["missing_prop"]);
    }
}
