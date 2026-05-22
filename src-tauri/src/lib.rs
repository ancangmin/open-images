use log::{info, warn, error};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct ImageMetadata {
    pub width: u32,
    pub height: u32,
    pub format: String,
    pub file_size: u64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ThumbnailResult {
    pub success: bool,
    pub path: String,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportConfig {
    pub format: String,       // "jpeg" | "png" | "webp"
    pub quality: u8,          // 0-100
    pub max_width: Option<u32>,
    pub max_height: Option<u32>,
}

// ── Rust 端命令 ──

#[tauri::command]
fn greet(name: &str) -> String {
    info!("greet called with name: {}", name);
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// 读取图片元数据（宽高/格式/文件大小）
#[tauri::command]
fn read_image_metadata(path: &str) -> Result<ImageMetadata, String> {
    use std::path::Path;

    info!("read_image_metadata: {}", path);

    let file_path = Path::new(path);
    let metadata = std::fs::metadata(file_path)
        .map_err(|e| {
            error!("无法读取文件 '{}': {}", path, e);
            format!("无法读取文件: {}", e)
        })?;

    let file_size = metadata.len();

    let img = image::open(path)
        .map_err(|e| {
            error!("无法解码图片 '{}': {}", path, e);
            format!("无法解码图片 (文件可能已损坏或格式不支持): {}", e)
        })?;

    let (w, h) = (img.width(), img.height());
    let fmt = match img.color() {
        image::ColorType::Rgb8 => "RGB",
        image::ColorType::Rgba8 => "RGBA",
        image::ColorType::L8 => "Grayscale",
        image::ColorType::Rgb16 => "RGB16",
        image::ColorType::Rgba16 => "RGBA16",
        image::ColorType::L16 => "Grayscale16",
        image::ColorType::La8 => "LA8",
        image::ColorType::La16 => "LA16",
        _ => "Unknown",
    };
    Ok(ImageMetadata {
        width: w,
        height: h,
        format: fmt.to_string(),
        file_size,
    })
}

/// 生成缩略图（最大边长 256px，JPEG 质量 80）
#[tauri::command]
fn generate_thumbnail(input_path: &str, output_path: &str, max_side: u32) -> Result<ThumbnailResult, String> {
    use image::imageops::FilterType;
    use std::path::Path;

    info!("generate_thumbnail: {} -> {} (max_side={})", input_path, output_path, max_side);

    let img = image::open(input_path).map_err(|e| format!("无法打开图片: {}", e))?;

    let (w, h) = (img.width(), img.height());
    let scale = (max_side as f64 / w as f64).min(max_side as f64 / h as f64).min(1.0);
    let new_w = (w as f64 * scale) as u32;
    let new_h = (h as f64 * scale) as u32;

    let thumb = img.resize_exact(new_w, new_h, FilterType::Lanczos3);

    let out_path = Path::new(output_path);
    if let Some(parent) = out_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {}", e))?;
    }

    thumb.save(output_path).map_err(|e| format!("保存缩略图失败: {}", e))?;

    Ok(ThumbnailResult {
        success: true,
        path: output_path.to_string(),
        width: new_w,
        height: new_h,
    })
}

/// 批量导出图片（异步友好）
#[tauri::command]
fn export_images(
    input_paths: Vec<String>,
    output_dir: String,
    config: ExportConfig,
) -> Result<Vec<String>, String> {
    use image::imageops::FilterType;
    use std::path::Path;

    info!("export_images: {} files to {} (format={})", input_paths.len(), output_dir, config.format);

    let out_dir = Path::new(&output_dir);
    std::fs::create_dir_all(out_dir).map_err(|e| format!("创建输出目录失败: {}", e))?;

    let mut results = Vec::new();

    for (i, path) in input_paths.iter().enumerate() {
        let mut img = image::open(path).map_err(|e| format!("打开 {} 失败: {}", path, e))?;

        // 可选缩放
        if let (Some(mw), Some(mh)) = (config.max_width, config.max_height) {
            let scale = (mw as f64 / img.width() as f64)
                .min(mh as f64 / img.height() as f64)
                .min(1.0);
            if scale < 1.0 {
                let nw = (img.width() as f64 * scale) as u32;
                let nh = (img.height() as f64 * scale) as u32;
                img = img.resize_exact(nw, nh, FilterType::Lanczos3);
            }
        }

        let ext = match config.format.as_str() {
            "jpeg" | "jpg" => "jpg",
            "webp" => "webp",
            _ => "png",
        };
        let out_path = out_dir.join(format!("zhihui_export_{:04}.{}", i, ext));
        img.save(&out_path).map_err(|e| format!("保存 {} 失败: {}", out_path.display(), e))?;

        results.push(out_path.to_string_lossy().to_string());
    }

    Ok(results)
}

/// 物理彻底删除单个本地图片文件
#[tauri::command]
fn delete_photo_file(path: &str) -> Result<(), String> {
    use std::fs;
    use std::path::Path;

    warn!("delete_photo_file: 正在物理删除 {}", path);

    let clean_path = path.replace('/', "\\");
    let file_path = Path::new(&clean_path);

    if file_path.exists() {
        // 2. 安全红线检查：必须是一个常规文件，绝不允许擦除目录
        if !file_path.is_file() {
            return Err("删除路径必须是一个常规图片文件，不能是目录！".into());
        }

        // 3. 安全红线检查：验证后缀名是否为安全图片格式，防止误删系统文件
        let ext = file_path.extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_lowercase();
        if !["jpg", "jpeg", "png", "webp"].contains(&ext.as_str()) {
            return Err(format!("出于安全保护考虑，禁止删除非图片格式文件 (.{})", ext));
        }

        fs::remove_file(file_path).map_err(|e| format!("物理删除文件失败 (文件可能被系统占用): {}", e))?;
        info!("delete_photo_file: 已成功删除 {}", clean_path);
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    info!("智绘 (ZhiHui) v{} 正在启动...", env!("CARGO_PKG_VERSION"));
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            read_image_metadata,
            generate_thumbnail,
            export_images,
            delete_photo_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
