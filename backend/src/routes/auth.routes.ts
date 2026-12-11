import { Router } from 'express';
import { registerUser, loginUser } from '../services/auth.service';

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

// POST /api/auth/login
// 200 + { user, token } on success
// 400 when fields are missing, 401 for invalid email or password
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await loginUser({ email, password });
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'Invalid email or password') {
      return res.status(401).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
