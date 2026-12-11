import { Router } from 'express';
import { registerUser } from '../services/auth.service';

const router = Router();

// POST /api/auth/register
// 201 + { user, token } on success
// 400 when fields are missing or the email is already registered
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: 'Name, email and password are required' });
    }

    const result = await registerUser({ name, email, password });
    return res.status(201).json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'Email already registered') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
