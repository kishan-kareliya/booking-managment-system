import { Response } from 'express';
import { query } from '../db/pool';
import { AuthRequest } from '../middleware/auth';

export const createBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, category, address, phone, email, timezone, buffer_time_minutes } = req.body;
    const result = await query(
      `INSERT INTO businesses (owner_id, name, description, category, address, phone, email, timezone, buffer_time_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user!.userId, name, description, category, address, phone, email, timezone || 'Asia/Kolkata', buffer_time_minutes || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const getMyBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query('SELECT * FROM businesses WHERE owner_id = $1 AND is_active = true', [req.user!.userId]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const getBusinessById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query('SELECT * FROM businesses WHERE id = $1 AND is_active = true', [req.params.id]);
    if (!result.rows.length) { res.status(404).json({ error: 'Business not found' }); return; }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const updateBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, category, address, phone, email, timezone, buffer_time_minutes } = req.body;
    const result = await query(
      `UPDATE businesses SET name=COALESCE($1,name), description=COALESCE($2,description),
       category=COALESCE($3,category), address=COALESCE($4,address), phone=COALESCE($5,phone),
       email=COALESCE($6,email), timezone=COALESCE($7,timezone),
       buffer_time_minutes=COALESCE($8,buffer_time_minutes)
       WHERE id=$9 AND owner_id=$10 RETURNING *`,
      [name, description, category, address, phone, email, timezone, buffer_time_minutes, req.params.id, req.user!.userId]
    );
    if (!result.rows.length) { res.status(404).json({ error: 'Business not found or unauthorized' }); return; }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const setWorkingHours = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { business_id, hours } = req.body;
    // Verify ownership
    const biz = await query('SELECT id FROM businesses WHERE id=$1 AND owner_id=$2', [business_id, req.user!.userId]);
    if (!biz.rows.length) { res.status(403).json({ error: 'Unauthorized' }); return; }
    // Delete existing and re-insert
    await query('DELETE FROM working_hours WHERE business_id=$1', [business_id]);
    for (const h of hours) {
      await query(
        'INSERT INTO working_hours (business_id, day_of_week, start_time, end_time, is_open) VALUES ($1,$2,$3,$4,$5)',
        [business_id, h.day_of_week, h.start_time, h.end_time, h.is_open]
      );
    }
    res.json({ success: true, message: 'Working hours updated' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const getWorkingHours = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query(
      'SELECT * FROM working_hours WHERE business_id=$1 ORDER BY day_of_week',
      [req.params.businessId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const addUnavailableDate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { business_id, date, reason, full_day, start_time, end_time } = req.body;
    const result = await query(
      'INSERT INTO unavailable_dates (business_id, date, reason, full_day, start_time, end_time) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [business_id, date, reason, full_day !== false, start_time, end_time]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const getAllBusinesses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { category, search } = req.query;
    let q = 'SELECT * FROM businesses WHERE is_active=true';
    const params: unknown[] = [];
    if (category) { params.push(category); q += ` AND category=$${params.length}`; }
    if (search) { params.push(`%${search}%`); q += ` AND name ILIKE $${params.length}`; }
    q += ' ORDER BY created_at DESC';
    const result = await query(q, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};
