import { Response } from 'express';
import { query } from '../db/pool';
import { AuthRequest } from '../middleware/auth';

export const addStaff = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { business_id, full_name, email, phone, role, service_ids } = req.body;
    const biz = await query('SELECT id FROM businesses WHERE id=$1 AND owner_id=$2', [business_id, req.user!.userId]);
    if (!biz.rows.length) { res.status(403).json({ error: 'Unauthorized' }); return; }
    const result = await query(
      `INSERT INTO staff (business_id, full_name, email, phone, role) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [business_id, full_name, email, phone, role || 'staff']
    );
    const staff = result.rows[0];
    if (service_ids?.length) {
      for (const sid of service_ids) {
        await query('INSERT INTO staff_services (staff_id, service_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [staff.id, sid]);
      }
    }
    res.status(201).json(staff);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const getStaffByBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await query(
      `SELECT s.*, array_agg(ss.service_id) FILTER (WHERE ss.service_id IS NOT NULL) as service_ids
       FROM staff s LEFT JOIN staff_services ss ON s.id=ss.staff_id
       WHERE s.business_id=$1 AND s.is_active=true GROUP BY s.id ORDER BY s.full_name`,
      [req.params.businessId]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const updateStaff = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { full_name, email, phone, role, is_active, service_ids } = req.body;
    const result = await query(
      `UPDATE staff SET full_name=COALESCE($1,full_name), email=COALESCE($2,email),
       phone=COALESCE($3,phone), role=COALESCE($4,role), is_active=COALESCE($5,is_active)
       WHERE id=$6 RETURNING *`,
      [full_name, email, phone, role, is_active, req.params.id]
    );
    if (!result.rows.length) { res.status(404).json({ error: 'Staff not found' }); return; }
    if (service_ids !== undefined) {
      await query('DELETE FROM staff_services WHERE staff_id=$1', [req.params.id]);
      for (const sid of service_ids) {
        await query('INSERT INTO staff_services (staff_id, service_id) VALUES ($1,$2)', [req.params.id, sid]);
      }
    }
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const deleteStaff = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await query('UPDATE staff SET is_active=false WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};

export const setStaffAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { staff_id, hours } = req.body;
    await query('DELETE FROM working_hours WHERE staff_id=$1', [staff_id]);
    for (const h of hours) {
      await query(
        'INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time, is_open) VALUES ($1,$2,$3,$4,$5)',
        [staff_id, h.day_of_week, h.start_time, h.end_time, h.is_open]
      );
    }
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
};
