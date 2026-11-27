import { getDbPool } from '../database/connection.js';

/**
 * GET /api/masters/countries
 * Returns list of active countries.
 */
export async function getCountries(req, res) {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query(
      'SELECT id, code, name, phone_code FROM countries WHERE is_active = TRUE ORDER BY name ASC'
    );

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'Countries retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Countries Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve countries',
    });
  }
}

/**
 * GET /api/masters/states?countryId=...
 * Returns list of active states, optionally filtered by countryId.
 */
export async function getStates(req, res) {
  try {
    const { countryId } = req.query;
    const pool = getDbPool();

    let query = 'SELECT id, country_id, code, name FROM states WHERE is_active = TRUE';
    const params = [];

    if (countryId) {
      query += ' AND country_id = ?';
      params.push(countryId);
    }

    query += ' ORDER BY name ASC';

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'States retrieved successfully',
    });
  } catch (error) {
    console.error('[Get States Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve states',
    });
  }
}

/**
 * GET /api/masters/cities?stateId=...
 * Returns list of active cities, optionally filtered by stateId.
 */
export async function getCities(req, res) {
  try {
    const { stateId } = req.query;
    const pool = getDbPool();

    let query = 'SELECT id, state_id, name FROM cities WHERE is_active = TRUE';
    const params = [];

    if (stateId) {
      query += ' AND state_id = ?';
      params.push(stateId);
    }

    query += ' ORDER BY name ASC';

    const [rows] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: rows,
      message: 'Cities retrieved successfully',
    });
  } catch (error) {
    console.error('[Get Cities Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve cities',
    });
  }
}
