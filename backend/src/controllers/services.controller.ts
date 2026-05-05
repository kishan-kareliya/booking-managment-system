import { Response } from 'express';
import { query } from '../db/pool';
import { AuthRequest } from '../middleware/auth';

export const createService = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { business_id, name, description, duration_minutes, price, color, max_concurrent_bookings } = req.body;
    const biz = await query('SELECT id FROM businesses WHERE id=$1 AND owner_id=$2', [business_id, req.user!.userId]);
    if (!biz.rows.length) { res.status(403).json({ error: 'Unauthorized' }); return; }
    const result = await query(
      `INSERT INTO services (business_id, name, description, duration_minutes, price, color, max_concurrent_bookings)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [business_id, name, description, duration_minutes || 60, price || 0, color || '#6366f1', max_concurrent_bookings || 1]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getServicesByBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query(
      'SELECT * FROM services WHERE business_id=$1 AND is_active=true ORDER BY name',
      [req.params.businessId]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const updateService = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, duration_minutes, price, color, is_active, max_concurrent_bookings } = req.body;
    const result = await query(
      `UPDATE services SET name=COALESCE($1,name), description=COALESCE($2,description),
       duration_minutes=COALESCE($3,duration_minutes), price=COALESCE($4,price),
       color=COALESCE($5,color), is_active=COALESCE($6,is_active),
       max_concurrent_bookings=COALESCE($7,max_concurrent_bookings)
       WHERE id=$8 RETURNING *`,
      [name, description, duration_minutes, price, color, is_active, max_concurrent_bookings, req.params.id]
    );
    if (!result.rows.length) { res.status(404).json({ error: 'Service not found' }); return; }
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const deleteService = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await query('UPDATE services SET is_active=false WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};
