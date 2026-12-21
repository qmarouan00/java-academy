use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const MAX_FILES: usize = 30;
const COMPILE_TIMEOUT_SECS: u64 = 15;
const RUN_TIMEOUT_SECS: u64 = 8;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceFile {
    pub path: String,
    pub content: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunPayload {
    pub files: Vec<SourceFile>,
    #[serde(default)]
    pub main_class: String,
    #[serde(default)]
    pub active_file: String,
    #[serde(default)]
    pub stdin: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub service: String,
    pub local: bool,
    pub multi_file: bool,
    pub java: Option<String>,
    pub error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResponse {
    pub runner: String,
    pub main_class: String,
    pub stdout: String,
    pub stderr: String,
    pub compile_output: String,
    pub exit_code: i32,
    pub timed_out: bool,
    pub signal: Option<String>,
    pub time_ms: u128,
}

fn sanitize_rel_path(raw: &str) -> Result<PathBuf, String> {
    let trimmed = raw.trim().replace('\\', "/");
    if trimmed.is_empty() || trimmed.starts_with('/') {
        return Err(format!("Chemin invalide : {}", raw));
    }
    let p = Path::new(&trimmed);
    let mut clean = PathBuf::new();
    for comp in p.components() {
        match comp {
            Component::Normal(seg) => clean.push(seg),
            _ => return Err(format!("Chemin non autorisé : {}", raw)),
        }
    }
    if clean.extension().and_then(|e| e.to_str()) != Some("java") {
        return Err(format!("Seuls les fichiers .java sont acceptés : {}", raw));
    }
    Ok(clean)
}

fn infer_main_class(files: &[SourceFile], requested: &str, active_file: &str) -> String {
    let req = requested.trim();
    if !req.is_empty() {
        return req.to_string();
    }
    // Try active file first, then any file containing `public static void main`
    let ordered: Vec<&SourceFile> = files
        .iter()
        .filter(|f| f.path == active_file)
        .chain(files.iter().filter(|f| f.path != active_file))
        .collect();

    for f in &ordered {
        if f.content.contains("static void main") {
            let pkg = f
                .content
                .lines()
                .find_map(|line| {
                    let t = line.trim();
                    t.strip_prefix("package ")
                        .and_then(|rest| rest.strip_suffix(';'))
                        .map(|s| s.trim().to_string())
                });
            let stem = Path::new(&f.path)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Main");
            return match pkg {
                Some(p) if !p.is_empty() => format!("{}.{}", p, stem),
                _ => stem.to_string(),
            };
        }
    }
    "Main".to_string()
}

fn run_with_timeout(
    mut cmd: Command,
    stdin_data: Option<&str>,
    timeout: Duration,
) -> Result<(String, String, i32, bool), String> {
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    if stdin_data.is_some() {
        cmd.stdin(Stdio::piped());
    } else {
        cmd.stdin(Stdio::null());
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Impossible de lancer le processus : {}", e))?;

    if let Some(input) = stdin_data {
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(input.as_bytes());
        }
    }

    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => {
                let output = child
                    .wait_with_output()
                    .map_err(|e| format!("Erreur lecture sortie : {}", e))?;
                let stdout = String::from_utf8_lossy(&output.stdout).to_string();
                let stderr = String::from_utf8_lossy(&output.stderr).to_string();
                let code = output.status.code().unwrap_or(-1);
                return Ok((stdout, stderr, code, false));
            }
            Ok(None) => {
                if start.elapsed() >= timeout {
                    let _ = child.kill();
                    let output = child.wait_with_output().ok();
                    let stdout = output
                        .as_ref()
                        .map(|o| String::from_utf8_lossy(&o.stdout).to_string())
                        .unwrap_or_default();
                    let stderr = output
                        .as_ref()
                        .map(|o| String::from_utf8_lossy(&o.stderr).to_string())
                        .unwrap_or_default();
                    return Ok((stdout, stderr, -1, true));
                }
                std::thread::sleep(Duration::from_millis(25));
            }
            Err(e) => return Err(format!("Erreur d'attente du processus : {}", e)),
        }
    }
}

#[tauri::command]
fn health_check() -> HealthResponse {
    match Command::new("javac").arg("-version").output() {
        Ok(out) if out.status.success() => {
            let version = String::from_utf8_lossy(&out.stdout)
                .trim()
                .to_string();
            let version = if version.is_empty() {
                String::from_utf8_lossy(&out.stderr).trim().to_string()
            } else {
                version
            };
            HealthResponse {
                service: "java-academy-local".to_string(),
                local: true,
                multi_file: true,
                java: Some(if version.is_empty() {
                    "JDK local".to_string()
                } else {
                    version
                }),
                error: None,
            }
        }
        Ok(_) | Err(_) => HealthResponse {
            service: "java-academy-local".to_string(),
            local: false,
            multi_file: false,
            java: None,
            error: Some("JDK introuvable (javac absent du PATH)".to_string()),
        },
    }
}

#[tauri::command]
fn run_java(payload: RunPayload) -> Result<RunResponse, String> {
    if payload.files.is_empty() {
        return Err("Aucun fichier Java fourni.".to_string());
    }
    if payload.files.len() > MAX_FILES {
        return Err(format!("Trop de fichiers (max {}).", MAX_FILES));
    }

    let started = Instant::now();
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let work_dir = std::env::temp_dir().join(format!("java-academy-{}", stamp));
    let out_dir = work_dir.join("out");
    fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Impossible de créer le dossier temporaire : {}", e))?;

    let mut java_paths: Vec<PathBuf> = Vec::new();
    for f in &payload.files {
        let rel = sanitize_rel_path(&f.path)?;
        let full = work_dir.join(&rel);
        if let Some(parent) = full.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Impossible de créer le dossier : {}", e))?;
        }
        fs::write(&full, f.content.as_bytes())
            .map_err(|e| format!("Impossible d'écrire {} : {}", f.path, e))?;
        java_paths.push(full);
    }

    let main_class = infer_main_class(&payload.files, &payload.main_class, &payload.active_file);

    // 1. Compilation
    let mut javac = Command::new("javac");
    javac.arg("-encoding").arg("UTF-8").arg("-d").arg(&out_dir);
    for p in &java_paths {
        javac.arg(p);
    }

    let (c_out, c_err, c_code, c_timeout) =
        run_with_timeout(javac, None, Duration::from_secs(COMPILE_TIMEOUT_SECS))?;
    let compile_output = format!("{}{}", c_out, c_err);

    if c_timeout || c_code != 0 {
        let _ = fs::remove_dir_all(&work_dir);
        return Ok(RunResponse {
            runner: "JDK local (Tauri)".to_string(),
            main_class,
            stdout: String::new(),
            stderr: String::new(),
            compile_output,
            exit_code: c_code,
            timed_out: c_timeout,
            signal: None,
            time_ms: started.elapsed().as_millis(),
        });
    }

    // 2. Exécution
    let mut java = Command::new("java");
    java.arg("-Xmx256m")
        .arg("-Dfile.encoding=UTF-8")
        .arg("-cp")
        .arg(&out_dir)
        .arg(&main_class);

    let (stdout, stderr, exit_code, timed_out) = run_with_timeout(
        java,
        Some(&payload.stdin),
        Duration::from_secs(RUN_TIMEOUT_SECS),
    )?;

    let _ = fs::remove_dir_all(&work_dir);

    Ok(RunResponse {
        runner: "JDK local (Tauri)".to_string(),
        main_class,
        stdout,
        stderr,
        compile_output,
        exit_code,
        timed_out,
        signal: None,
        time_ms: started.elapsed().as_millis(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![health_check, run_java])
        .run(tauri::generate_context!())
        .expect("error while running Java Academy desktop application");
}
