import { Router } from 'express';
import { prisma } from '../index';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'nexcrm-fallback-secret-key-2026';

const router = Router();

// Get all users
router.get('/', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        userGroup: true,
        permissions: true,
        createdAt: true
      },
      orderBy: { name: 'asc' }
    });
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching users' });
  }
});

// Create a new user
router.post('/', async (req, res) => {
  try {
    const { name, email, password, role, userGroup, permissions } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, E-Mail und Passwort sind erforderlich' });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Ein Benutzer mit dieser E-Mail existiert bereits' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password_hash: hashedPassword,
        role: role || 'user',
        userGroup: userGroup || 'Keine',
        permissions: permissions || 'dashboard,customers,leads,products,kanban,procurement,sales,accounting,calendar,timetracking,nextcloud,ai,settings'
      }
    });

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      userGroup: user.userGroup,
      permissions: user.permissions
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating user' });
  }
});

// Update a user
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, role, userGroup, permissions } = req.body;

    const data: any = {
      name,
      email,
      role,
      userGroup,
      permissions
    };

    if (password && password.trim() !== '') {
      data.password_hash = await bcrypt.hash(password, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data
    });

    res.json(updatedUser);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating user' });
  }
});

// Rename user group in bulk
router.post('/rename-group', async (req, res) => {
  try {
    const { oldName, newName } = req.body;
    if (!oldName || !newName) {
      return res.status(400).json({ error: 'oldName and newName are required' });
    }

    await prisma.user.updateMany({
      where: { userGroup: oldName },
      data: { userGroup: newName }
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error renaming user group' });
  }
});

// Delete a user
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.user.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting user' });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'E-Mail und Passwort sind erforderlich' });
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { name: email }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Ungültiger Benutzername/E-Mail oder Passwort' });
    }

    // Check if the password matches the hash
    let isValidPassword = false;
    let needsMigration = false;

    if (user.password_hash.startsWith('$2a$') || user.password_hash.startsWith('$2b$')) {
      // It's a bcrypt hash
      isValidPassword = await bcrypt.compare(password, user.password_hash);
    } else {
      // Plain text check (transparent migration)
      if (user.password_hash === password) {
        isValidPassword = true;
        needsMigration = true;
      }
    }

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Ungültiger Benutzername/E-Mail oder Passwort' });
    }

    // Migrate password to bcrypt if needed
    if (needsMigration) {
      const hashedMigratedPassword = await bcrypt.hash(password, 10);
      await prisma.user.update({
        where: { id: user.id },
        data: { password_hash: hashedMigratedPassword }
      });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        userGroup: user.userGroup,
        permissions: user.permissions
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error logging in user' });
  }
});

// Seeding default admin user if no users exist
const ensureAdminUserExists = async () => {
  try {
    const adminByEmail = await prisma.user.findUnique({
      where: { email: 'admin@nexcrm.de' }
    });
    if (!adminByEmail) {
      const adminHash = await bcrypt.hash('admin', 10);
      await prisma.user.create({
        data: {
          name: 'admin',
          email: 'admin@nexcrm.de',
          password_hash: adminHash,
          role: 'admin',
          userGroup: 'Geschäftsleitung',
          permissions: 'dashboard,customers,leads,products,kanban,procurement,sales,accounting,contracts,calendar,timetracking,nextcloud,ai,settings'
        }
      });
      console.log('Seeded default admin user: admin / admin');
    } else {
      let updated = false;
      const updateData: any = {};
      
      if (adminByEmail.name !== 'admin') {
        updateData.name = 'admin';
        updated = true;
      }
      
      if (adminByEmail.permissions && !adminByEmail.permissions.includes('contracts')) {
        updateData.permissions = adminByEmail.permissions + ',contracts';
        updated = true;
      }
      
      if (adminByEmail.permissions && !adminByEmail.permissions.includes('accounting')) {
        updateData.permissions = (updateData.permissions || adminByEmail.permissions) + ',accounting';
        updated = true;
      }

      if (adminByEmail.password_hash !== 'admin') {
        updateData.password_hash = 'admin';
        updated = true;
      }
      
      if (updated) {
        await prisma.user.update({
          where: { email: 'admin@nexcrm.de' },
          data: updateData
        });
        console.log('Updated admin user name/permissions/password.');
      }
    }
  } catch (error) {
    console.error('Error seeding default admin user', error);
  }
};
setTimeout(() => {
  ensureAdminUserExists();
}, 2000);

export default router;
