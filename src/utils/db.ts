import Database from '@tauri-apps/plugin-sql';

let dbInstance: Database | null = null;

export async function initDB() {
  if (dbInstance) return dbInstance;
  try {
    // connect to a sqlite database called zhihui.db
    dbInstance = await Database.load('sqlite:zhihui.db');

    // Create Photos table
    await dbInstance.execute(`
      CREATE TABLE IF NOT EXISTS photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT UNIQUE NOT NULL,
        filename TEXT NOT NULL,
        add_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_edited BOOLEAN DEFAULT 0,
        metadata_json TEXT
      )
    `);

    // Create Recipes table
    await dbInstance.execute(`
      CREATE TABLE IF NOT EXISTS recipes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        params_json TEXT NOT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create Tags table
    await dbInstance.execute(`
      CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        photo_id INTEGER NOT NULL,
        label TEXT NOT NULL,
        confidence REAL,
        FOREIGN KEY(photo_id) REFERENCES photos(id) ON DELETE CASCADE
      )
    `);

    console.log("Database initialized successfully.");
    return dbInstance;
  } catch (error) {
    console.error("Failed to initialize database:", error);
    throw error;
  }
}

export async function getDB() {
  if (!dbInstance) {
    return await initDB();
  }
  return dbInstance;
}

// --- CRUD 操作封装 ---

export interface PhotoRecord {
  id: number;
  path: string;
  filename: string;
  add_time: string;
  is_edited: number;
  metadata_json: string | null;
  aiTag?: string;
  confidence?: number;
}

export interface RecipeRecord {
  id: number;
  name: string;
  params_json: string;
  create_time: string;
}

// 1. 获取所有图片（附带关联的 AI 标签信息）
export async function getPhotosFromDB(): Promise<PhotoRecord[]> {
  const db = await getDB();
  // 使用 LEFT JOIN 一并查出标签
  const rows = await db.select<any[]>(`
    SELECT p.*, t.label as aiTag, t.confidence 
    FROM photos p 
    LEFT JOIN tags t ON p.id = t.photo_id
    ORDER BY p.id DESC
  `);
  return rows.map(row => ({
    ...row,
    is_edited: Number(row.is_edited)
  }));
}

// 2. 导入保存图片（如果路径重复则忽略）
export async function savePhotoToDB(path: string, filename: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    'INSERT OR IGNORE INTO photos (path, filename) VALUES ($1, $2)',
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
  const existing = await db.select<any[]>('SELECT id FROM tags WHERE photo_id = $1', [photoId]);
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
