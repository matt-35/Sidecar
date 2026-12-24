use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use tempfile::NamedTempFile;
use thiserror::Error;

const SENTINEL: &str = "{ready}";

#[derive(Error, Debug)]
pub enum ExifToolError {
    #[error("ExifTool not found. Install it with `brew install exiftool` (macOS) or add exiftool to your PATH.")]
    NotFound,
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Failed to parse ExifTool JSON output: {0}")]
    Json(#[from] serde_json::Error),
    #[error("ExifTool error: {0}")]
    CommandFailed(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExifToolStatus {
    pub available: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveOptions {
    pub overwrite_original: bool,
    pub create_backup: bool,
    pub output_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StripOptions {
    pub strip_gps: bool,
    pub strip_serials: bool,
    pub strip_personal: bool,
    pub strip_lightroom: bool,
    pub strip_credentials: bool,
    pub strip_history: bool,
    pub strip_thumbnails: bool,
    pub strip_technical: bool,
    pub keep_orientation: bool,
    pub keep_icc: bool,
}

pub struct ExifToolProcess {
    executable: PathBuf,
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
    arg_seq: u64,
}

/// Locate ExifTool binary: bundled app resources first, then PATH / system fallbacks.
pub fn find_exiftool() -> Option<PathBuf> {
    let binary_name = if cfg!(windows) { "exiftool.exe" } else { "exiftool" };

    // 1. Check bundled resource directory inside the packaged app
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let bundled_candidates = [
                // macOS .app bundle: Contents/MacOS/<exe> -> Contents/Resources/resources/exiftool/exiftool
                exe_dir.join("../Resources/resources/exiftool").join(binary_name),
                exe_dir.join("../Resources/exiftool").join(binary_name),
                // Windows / Linux packaged layout
                exe_dir.join("resources/exiftool").join(binary_name),
                exe_dir.join("exiftool").join(binary_name),
            ];
            for candidate in bundled_candidates {
                if candidate.is_file() {
                    return Some(candidate);
                }
            }
        }
    }

    // 2. Development workspace fallback (before bundling)
    let dev_bundled = PathBuf::from("src-tauri/resources/exiftool").join(binary_name);
    if dev_bundled.is_file() {
        return Some(dev_bundled);
    }

    // 3. Check PATH
    if let Ok(path_var) = std::env::var("PATH") {
        let sep = if cfg!(windows) { ';' } else { ':' };
        for dir in path_var.split(sep) {
            let candidate = PathBuf::from(dir).join(binary_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    // 4. Common macOS / Linux / Windows locations
    let fallbacks: &[&str] = if cfg!(target_os = "macos") {
        &["/opt/homebrew/bin/exiftool", "/usr/local/bin/exiftool", "/usr/bin/exiftool"]
    } else if cfg!(windows) {
        &["C:\\exiftool\\exiftool.exe", "C:\\Program Files\\ExifTool\\exiftool.exe"]
    } else {
        &["/usr/bin/exiftool", "/usr/local/bin/exiftool"]
    };

    for path in fallbacks {
        let p = PathBuf::from(path);
        if p.is_file() {
            return Some(p);
        }
    }

    None
}

pub fn probe_exiftool() -> ExifToolStatus {
    let Some(path) = find_exiftool() else {
        return ExifToolStatus {
            available: false,
            path: None,
            version: None,
            error: Some(
                "ExifTool was not found. Install it via `brew install exiftool` on macOS or add `exiftool.exe` to PATH on Windows."
                    .to_string(),
            ),
        };
    };

    match Command::new(&path).arg("-ver").output() {
        Ok(out) if out.status.success() => ExifToolStatus {
            available: true,
            path: Some(path.to_string_lossy().to_string()),
            version: Some(String::from_utf8_lossy(&out.stdout).trim().to_string()),
            error: None,
        },
        Ok(out) => ExifToolStatus {
            available: false,
            path: Some(path.to_string_lossy().to_string()),
            version: None,
            error: Some(String::from_utf8_lossy(&out.stderr).trim().to_string()),
        },
        Err(e) => ExifToolStatus {
            available: false,
            path: Some(path.to_string_lossy().to_string()),
            version: None,
            error: Some(e.to_string()),
        },
    }
}

impl ExifToolProcess {
    pub fn spawn() -> Result<Self, ExifToolError> {
        let executable = find_exiftool().ok_or(ExifToolError::NotFound)?;
        let mut child = Command::new(&executable)
            .args([
                "-stay_open",
                "True",
                "-@",
                "-",
                "-common_args",
                "-charset",
                "filename=UTF8",
                "-charset",
                "UTF8",
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;

        let stdin = child.stdin.take().ok_or_else(|| {
            ExifToolError::CommandFailed("Failed to open ExifTool stdin".to_string())
        })?;
        let stdout = child.stdout.take().ok_or_else(|| {
            ExifToolError::CommandFailed("Failed to open ExifTool stdout".to_string())
        })?;

        Ok(Self {
            executable,
            child,
            stdin,
            stdout: BufReader::new(stdout),
            arg_seq: 0,
        })
    }

    pub fn shutdown(&mut self) {
        let _ = self.stdin.write_all(b"-stay_open\nFalse\n");
        let _ = self.stdin.flush();
        let _ = self.child.wait();
    }

    fn execute(&mut self, args: &[String]) -> Result<String, ExifToolError> {
        self.arg_seq += 1;
        for arg in args {
            writeln!(self.stdin, "{arg}")?;
        }
        writeln!(self.stdin, "-execute{}", self.arg_seq)?;
        self.stdin.flush()?;

        let marker = format!("{{ready{}}}", self.arg_seq);
        let mut output = String::new();
        let mut line = String::new();

        loop {
            line.clear();
            let bytes = self.stdout.read_line(&mut line)?;
            if bytes == 0 {
                return Err(ExifToolError::CommandFailed(
                    "ExifTool process terminated unexpectedly".to_string(),
                ));
            }
            let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
            if trimmed == marker || trimmed == SENTINEL {
                break;
            }
            output.push_str(&line);
        }

        Ok(output)
    }

    pub fn read_metadata(&mut self, path: &str) -> Result<Map<String, Value>, ExifToolError> {
        let args = vec![
            "-j".to_string(),
            "-G1".to_string(),
            "-a".to_string(),
            "-u".to_string(),
            "-struct".to_string(),
            "-api".to_string(),
            "LargeFileSupport=1".to_string(),
            path.to_string(),
        ];

        let raw = self.execute(&args)?;
        let parsed: Vec<Value> = serde_json::from_str(&raw)?;
        let first = parsed
            .into_iter()
            .next()
            .ok_or_else(|| ExifToolError::CommandFailed(format!("No metadata returned for {path}")))?;

        match first {
            Value::Object(map) => Ok(map),
            _ => Err(ExifToolError::CommandFailed(
                "Unexpected non-object JSON from ExifTool".to_string(),
            )),
        }
    }

    pub fn write_metadata(
        &self,
        path: &str,
        edits: &HashMap<String, Value>,
        options: &SaveOptions,
    ) -> Result<String, ExifToolError> {
        if edits.is_empty() {
            return Ok(path.to_string());
        }

        let target_path = if let Some(out) = &options.output_path {
            std::fs::copy(path, out)?;
            out.clone()
        } else {
            path.to_string()
        };

        let mut argfile = NamedTempFile::new()?;
        writeln!(argfile, "-charset")?;
        writeln!(argfile, "UTF8")?;
        writeln!(argfile, "-charset")?;
        writeln!(argfile, "filename=UTF8")?;
        writeln!(argfile, "-sep")?;
        writeln!(argfile, "||")?;

        if options.overwrite_original || options.output_path.is_some() || !options.create_backup {
            writeln!(argfile, "-overwrite_original")?;
        }

        for line in build_edit_args(edits) {
            writeln!(argfile, "{line}")?;
        }

        writeln!(argfile, "{target_path}")?;
        argfile.flush()?;

        let output = Command::new(&self.executable)
            .arg("-@")
            .arg(argfile.path())
            .output()?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let stdout = String::from_utf8_lossy(&output.stdout);
            return Err(ExifToolError::CommandFailed(format!(
                "{} {}",
                stderr.trim(),
                stdout.trim()
            )));
        }

        Ok(target_path)
    }

    pub fn strip_metadata(
        &self,
        src: &str,
        dest: &str,
        options: &StripOptions,
    ) -> Result<String, ExifToolError> {
        if Path::new(src) != Path::new(dest) {
            std::fs::copy(src, dest)?;
        }

        let mut argfile = NamedTempFile::new()?;
        writeln!(argfile, "-overwrite_original")?;
        for line in build_strip_args(options) {
            writeln!(argfile, "{line}")?;
        }
        writeln!(argfile, "{dest}")?;
        argfile.flush()?;

        let output = Command::new(&self.executable)
            .arg("-@")
            .arg(argfile.path())
            .output()?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let stdout = String::from_utf8_lossy(&output.stdout);
            return Err(ExifToolError::CommandFailed(format!(
                "{} {}",
                stderr.trim(),
                stdout.trim()
            )));
        }

        Ok(dest.to_string())
    }

    pub fn extract_preview(&self, path: &str) -> Result<String, ExifToolError> {
        let ext = Path::new(path)
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();

        // Native webview formats: read directly for crisp full preview
        if matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "webp" | "gif") {
            let bytes = std::fs::read(path)?;
            let mime = match ext.as_str() {
                "png" => "image/png",
                "webp" => "image/webp",
                "gif" => "image/gif",
                _ => "image/jpeg",
            };
            return Ok(format!("data:{mime};base64,{}", BASE64.encode(&bytes)));
        }

        // RAW / DNG / TIFF / HEIC: extract embedded JPEG preview via ExifTool
        for tag in ["-PreviewImage", "-JpgFromRaw", "-ThumbnailImage"] {
            let out = Command::new(&self.executable)
                .args(["-b", tag, path])
                .output()?;
            if out.status.success() && out.stdout.len() > 100 {
                return Ok(format!("data:image/jpeg;base64,{}", BASE64.encode(&out.stdout)));
            }
        }

        Err(ExifToolError::CommandFailed(format!(
            "No embedded preview found in {path}"
        )))
    }
}

/// Convert a map of tag -> JSON value into ExifTool argfile lines.
pub fn build_edit_args(edits: &HashMap<String, Value>) -> Vec<String> {
    let mut keys: Vec<&String> = edits.keys().collect();
    keys.sort();

    let mut lines = Vec::new();
    for key in keys {
        let val = &edits[key];
        match val {
            Value::Null => {
                lines.push(format!("-{key}="));
            }
            Value::Bool(b) => {
                lines.push(format!("-{key}={}", if *b { "True" } else { "False" }));
            }
            Value::Number(n) => {
                lines.push(format!("-{key}={n}"));
            }
            Value::String(s) => {
                let sanitized = s.replace('\r', " ").replace('\n', " ");
                lines.push(format!("-{key}={sanitized}"));
            }
            Value::Array(arr) => {
                if arr.is_empty() {
                    lines.push(format!("-{key}="));
                } else {
                    let joined = arr
                        .iter()
                        .map(|item| match item {
                            Value::String(s) => s.replace('\r', " ").replace('\n', " "),
                            other => other.to_string().trim_matches('"').to_string(),
                        })
                        .collect::<Vec<_>>()
                        .join("||");
                    lines.push(format!("-{key}={joined}"));
                }
            }
            Value::Object(obj) => {
                // Fallback: stringify structured objects when needed
                if let Ok(s) = serde_json::to_string(obj) {
                    lines.push(format!("-{key}={s}"));
                }
            }
        }
    }
    lines
}

/// Build ExifTool argfile lines for privacy stripping.
pub fn build_strip_args(options: &StripOptions) -> Vec<String> {
    let mut lines = Vec::new();

    if options.strip_technical
        && options.strip_gps
        && options.strip_serials
        && options.strip_personal
        && options.strip_lightroom
        && options.strip_credentials
        && options.strip_history
        && options.strip_thumbnails
    {
        lines.push("-all=".to_string());
        if options.keep_orientation || options.keep_icc {
            lines.push("-tagsfromfile".to_string());
            lines.push("@".to_string());
            if options.keep_orientation {
                lines.push("-Orientation".to_string());
            }
            if options.keep_icc {
                lines.push("-ICC_Profile".to_string());
            }
        }
        return lines;
    }

    if options.strip_gps {
        lines.push("-GPS:all=".to_string());
        lines.push("-XMP-exif:GPSLatitude=".to_string());
        lines.push("-XMP-exif:GPSLongitude=".to_string());
        lines.push("-XMP-exif:GPSAltitude=".to_string());
    }

    if options.strip_serials {
        for tag in [
            "SerialNumber",
            "InternalSerialNumber",
            "BodySerialNumber",
            "LensSerialNumber",
            "CameraSerialNumber",
            "OwnerName",
            "CameraOwnerName",
        ] {
            lines.push(format!("-{tag}="));
        }
    }

    if options.strip_personal {
        for tag in [
            "Artist",
            "By-line",
            "Creator",
            "Copyright",
            "CopyrightNotice",
            "Rights",
            "Credit",
            "Source",
            "Contact",
            "XMP-dc:Creator",
            "XMP-dc:Rights",
            "XMP-dc:Title",
            "XMP-dc:Description",
            "XMP-dc:Subject",
            "IPTC:Keywords",
            "IPTC:Caption-Abstract",
            "IPTC:ObjectName",
            "IPTC:Headline",
            "XMP-photoshop:Headline",
            "XMP-photoshop:Credit",
        ] {
            lines.push(format!("-{tag}="));
        }
    }

    if options.strip_lightroom {
        lines.push("-XMP-crs:all=".to_string());
        lines.push("-XMP-lr:all=".to_string());
        lines.push("-XMP:FilterList=".to_string());
    }

    if options.strip_credentials {
        lines.push("-XMP-dcterms:Provenance=".to_string());
        lines.push("-JUMBF:all=".to_string());
        lines.push("-C2PA:all=".to_string());
        lines.push("-XMP-c2pa:all=".to_string());
    }

    if options.strip_history {
        lines.push("-XMP-xmpMM:History=".to_string());
        lines.push("-XMP-xmpMM:all=".to_string());
    }

    if options.strip_thumbnails {
        lines.push("-ThumbnailImage=".to_string());
        lines.push("-PreviewImage=".to_string());
        lines.push("-JpgFromRaw=".to_string());
    }

    if options.strip_technical {
        lines.push("-EXIF:all=".to_string());
        if options.keep_orientation {
            lines.push("-tagsfromfile".to_string());
            lines.push("@".to_string());
            lines.push("-Orientation".to_string());
        }
    }

    lines
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn builds_edit_args_for_mixed_types() {
        let mut edits = HashMap::new();
        edits.insert("XMP-dc:Title".to_string(), json!("Sunset\nBeach"));
        edits.insert("XMP-xmp:Rating".to_string(), json!(5));
        edits.insert("XMP-crs:AutoTone".to_string(), json!(true));
        edits.insert("GPS:GPSLatitude".to_string(), Value::Null);
        edits.insert("XMP-dc:Subject".to_string(), json!(["sunset", "ocean"]));

        let args = build_edit_args(&edits);
        assert!(args.contains(&"-GPS:GPSLatitude=".to_string()));
        assert!(args.contains(&"-XMP-crs:AutoTone=True".to_string()));
        assert!(args.contains(&"-XMP-dc:Subject=sunset||ocean".to_string()));
        assert!(args.contains(&"-XMP-dc:Title=Sunset Beach".to_string()));
        assert!(args.contains(&"-XMP-xmp:Rating=5".to_string()));
    }

    #[test]
    fn builds_full_strip_args_preserving_icc_and_orientation() {
        let opts = StripOptions {
            strip_gps: true,
            strip_serials: true,
            strip_personal: true,
            strip_lightroom: true,
            strip_credentials: true,
            strip_history: true,
            strip_thumbnails: true,
            strip_technical: true,
            keep_orientation: true,
            keep_icc: true,
        };
        let args = build_strip_args(&opts);
        assert_eq!(
            args,
            vec!["-all=", "-tagsfromfile", "@", "-Orientation", "-ICC_Profile"]
        );
    }

    #[test]
    fn builds_selective_privacy_strip_args() {
        let opts = StripOptions {
            strip_gps: true,
            strip_serials: true,
            strip_personal: false,
            strip_lightroom: false,
            strip_credentials: false,
            strip_history: false,
            strip_thumbnails: false,
            strip_technical: false,
            keep_orientation: true,
            keep_icc: true,
        };
        let args = build_strip_args(&opts);
        assert!(args.contains(&"-GPS:all=".to_string()));
        assert!(args.contains(&"-SerialNumber=".to_string()));
        assert!(!args.contains(&"-XMP-crs:all=".to_string()));
        assert!(!args.contains(&"-all=".to_string()));
    }
}
