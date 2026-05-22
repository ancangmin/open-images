import Database from '@tauri-apps/plugin-sql';

let dbPromise: Promise<Database> | null = null;

export async function initDB(): Promise<Database> {
  // 使用 ??= 避免竞态条件：如果已有初始化中的 Promise，直接复用
  dbPromise ??= (async () => {
    try {
      console.log('Loading SQLite database zhihui.db...');
      const db = await Database.load('sqlite:zhihui.db');

      // 1. 创建版本控制表
      await db.execute(`
        CREATE TABLE IF NOT EXISTS schema_version (
          version INTEGER PRIMARY KEY,
          applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      const rows = await db.select<{ version: number }[]>('SELECT MAX(version) as version FROM schema_version');
      const currentVersion = rows[0]?.version ?? 0;

      // 2. 建立所有核心库表
      await db.execute(`
        CREATE TABLE IF NOT EXISTS photos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          path TEXT UNIQUE NOT NULL,
          filename TEXT NOT NULL,
          add_time DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_edited BOOLEAN DEFAULT 0,
          metadata_json TEXT
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS recipes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          params_json TEXT NOT NULL,
          create_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          photo_id INTEGER NOT NULL,
          label TEXT NOT NULL,
          confidence REAL,
          FOREIGN KEY(photo_id) REFERENCES photos(id) ON DELETE CASCADE
        )
      `);

      // 3. 动态补齐扩展字段（仅忽略"重复列名"错误）
      for (const col of [
        'width INTEGER',
        'height INTEGER',
        'file_size INTEGER',
        'exif_json TEXT',
        'thumbnail_path TEXT',
        'rating INTEGER DEFAULT 0',
        "flag VARCHAR(10) DEFAULT 'none'",
        "quality_issues TEXT DEFAULT '[]'",
        "diagnostic_status VARCHAR(20) DEFAULT 'pending'"
      ]) {
        try {
          await db.execute(`ALTER TABLE photos ADD COLUMN ${col}`);
        } catch (err: unknown) {
          if (!String(err).includes('duplicate column name')) {
            console.error(`Failed to add column ${col}:`, err);
          }
        }
      }

      // 4. 创建相册目录表与编辑历史表
      await db.execute(`
        CREATE TABLE IF NOT EXISTS folders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          path TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          add_time DATETIME DEFAULT CURRENT_TIMESTAMP,
          is_watching BOOLEAN DEFAULT 0
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS edit_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          photo_id INTEGER NOT NULL,
          step_index INTEGER NOT NULL,
          action_type TEXT NOT NULL,
          params_json TEXT NOT NULL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(photo_id) REFERENCES photos(id) ON DELETE CASCADE
        )
      `);

      // 5. 动态补齐其它关联表的升级字段
      const altCols: [string, string][] = [
        ['tags', "source TEXT DEFAULT 'ai'"],
        ['tags', 'model_version TEXT'],
        ['recipes', 'description TEXT'],
        ['recipes', 'preview_thumbnail TEXT'],
        ['recipes', "category TEXT DEFAULT '自定义'"],
      ];
      for (const [table, col] of altCols) {
        try {
          await db.execute(`ALTER TABLE ${table} ADD COLUMN ${col}`);
        } catch (err: unknown) {
          if (!String(err).includes('duplicate column name')) {
            console.error(`Failed to add column ${table}.${col}:`, err);
          }
        }
      }

      // 6. 更新最大迁移版本号记录
      if (currentVersion < 2) {
        await db.execute('INSERT OR REPLACE INTO schema_version (version) VALUES (2)');
      }

      console.log(`Database successfully initialized (schema v${Math.max(currentVersion, 2)}).`);
      return db;
    } catch (error) {
      dbPromise = null; // 发生故障时清除 Promise 锁，以便下一次重试
      console.error("Failed to initialize database:", error);
      throw error;
    }
  })();

  return dbPromise;
}

export async function getDB(): Promise<Database> {
  return initDB();
}

// --- CRUD 操作封装 ---

export interface PhotoRecord {
  id: number;
  path: string;
  filename: string;
  add_time: string;
  is_edited: number;
  metadata_json: string | null;
  rating?: number;
  flag?: 'picked' | 'rejected' | 'none';
  quality_issues?: string;
  diagnostic_status?: 'pending' | 'completed' | 'failed';
  aiTag?: string;
  confidence?: number;
}

export interface RecipeRecord {
  id: number;
  name: string;
  params_json: string;
  create_time: string;
}

// 1. 获取所有图片（附带最高置信度 AI 标签，避免多标签导致重复行）
export async function getPhotosFromDB(): Promise<PhotoRecord[]> {
  const db = await getDB();
  const rows = await db.select<PhotoRecord[]>(`
    SELECT p.*, t.label as aiTag, t.confidence
    FROM photos p
    LEFT JOIN tags t ON t.id = (
      SELECT id FROM tags
      WHERE photo_id = p.id
      ORDER BY confidence DESC
      LIMIT 1
    )
    ORDER BY p.id DESC
  `);
  return rows.map(row => ({
    ...row,
    is_edited: Number(row.is_edited)
  }));
}

// 2. 导入保存图片（路径重复时更新文件名和时间戳）
export async function savePhotoToDB(path: string, filename: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    `INSERT INTO photos (path, filename, add_time)
     VALUES ($1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT(path) DO UPDATE SET
       filename = excluded.filename,
       add_time = CURRENT_TIMESTAMP`,
    [path, filename]
  );
}

// 3. 删除照片（根据 ID，由于建表时有 ON DELETE CASCADE，会关联删除 tags）
export async function deletePhotoFromDB(id: number): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM photos WHERE id = $1', [id]);
}

// 4. 保存照片的 AI 标签
export async function savePhotoTagToDB(photoId: number, label: string, confidence: number): Promise<void> {
  const db = await getDB();
  // 先检查该照片是否已经有标签，如果有则更新，没有则插入
  const existing = await db.select<{ id: number }[]>('SELECT id FROM tags WHERE photo_id = $1', [photoId]);
  if (existing.length > 0) {
    await db.execute(
      'UPDATE tags SET label = $1, confidence = $2 WHERE photo_id = $3',
      [label, confidence, photoId]
    );
  } else {
    await db.execute(
      'INSERT INTO tags (photo_id, label, confidence) VALUES ($1, $2, $3)',
      [photoId, label, confidence]
    );
  }
}

// 5. 更新照片编辑参数与状态
export async function updatePhotoMetadataInDB(id: number, isEdited: boolean, metadataJson: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    'UPDATE photos SET is_edited = $1, metadata_json = $2 WHERE id = $3',
    [isEdited ? 1 : 0, metadataJson, id]
  );
}

// 6. 获取所有配方
export async function getRecipesFromDB(): Promise<RecipeRecord[]> {
  const db = await getDB();
  return await db.select<RecipeRecord[]>('SELECT * FROM recipes ORDER BY id DESC');
}

// 7. 新增配方
export async function saveRecipeToDB(name: string, paramsJson: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    'INSERT INTO recipes (name, params_json) VALUES ($1, $2)',
    [name, paramsJson]
  );
}

// 8. 删除配方
export async function deleteRecipeFromDB(id: number): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM recipes WHERE id = $1', [id]);
}

// 9. 更新照片的评级
export async function updatePhotoRatingInDB(id: number, rating: number): Promise<void> {
  const db = await getDB();
  await db.execute('UPDATE photos SET rating = $1 WHERE id = $2', [rating, id]);
}

// 10. 更新照片的 Pick/Reject 标记
export async function updatePhotoFlagInDB(id: number, flag: 'picked' | 'rejected' | 'none'): Promise<void> {
  const db = await getDB();
  await db.execute('UPDATE photos SET flag = $1 WHERE id = $2', [flag, id]);
}

// 11. 更新照片的质量诊断状态与缺陷
export async function updatePhotoDiagnosticsInDB(id: number, status: 'pending' | 'completed' | 'failed', issuesJson: string): Promise<void> {
  const db = await getDB();
  await db.execute('UPDATE photos SET diagnostic_status = $1, quality_issues = $2 WHERE id = $3', [status, issuesJson, id]);
}
