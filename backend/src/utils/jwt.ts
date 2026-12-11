import jwt from 'jsonwebtoken';

// Create a JWT for a logged-in user.
// The token only carries the user id — the server looks the user
// up from the database on each protected request.
export function signToken(userId: number): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return jwt.sign({ userId }, secret, { expiresIn: '1d' });
}
