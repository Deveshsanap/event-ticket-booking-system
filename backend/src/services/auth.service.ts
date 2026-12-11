import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';
import { signToken } from '../utils/jwt';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

// Register a new user:
// - reject a duplicate email (the brief: email is unique)
// - store only a bcrypt hash, never the plain password
// - return the user (without password) plus a JWT
export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw new Error('Email already registered');
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      password: hashedPassword,
    },
  });

  const token = signToken(user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  };
}

export interface LoginInput {
  email: string;
  password: string;
}

// Log a user in:
// - find the user by email
// - compare the given password with the stored bcrypt hash
// - same error for unknown email and wrong password, so an
//   attacker cannot tell which one was wrong
// - return the user (without password) plus a JWT
export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new Error('Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password);
  if (!passwordMatches) {
    throw new Error('Invalid email or password');
  }

  const token = signToken(user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  };
}
