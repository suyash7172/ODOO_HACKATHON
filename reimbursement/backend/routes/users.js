const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');

const ALL_ROLES = ['employee', 'manager', 'admin', 'cfo', 'finance', 'director'];
const APPROVER_ROLES = ['manager', 'admin', 'cfo', 'finance', 'director'];

// GET /users — all company users (admin only)
router.get('/', auth, requireRole('admin'), async (req, res) => {
  try {
    const users = await User.find({ company: req.user.company._id })
      .populate('manager', 'name email role')
      .select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /users/approvers — all users who can be approvers (for building rules)
router.get('/approvers', auth, async (req, res) => {
  try {
    const approvers = await User.find({
      company: req.user.company._id,
      role: { $in: APPROVER_ROLES }
    }).select('name email role');
    res.json(approvers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /users/managers — users who can be assigned as manager (for "Reports To")
router.get('/managers', auth, async (req, res) => {
  try {
    const managers = await User.find({
      company: req.user.company._id,
      role: { $in: ['manager', 'admin', 'director'] }
    }).select('name email role');
    res.json(managers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /users — create user (admin only)
router.post('/', auth, requireRole('admin'), async (req, res) => {
  try {
    const { name, email, password, role, managerId, isManagerApprover } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already in use' });

    const user = await User.create({
      name, email, password,
      role: role || 'employee',
      company: req.user.company._id,
      manager: managerId || null,
      isManagerApprover: isManagerApprover || false
    });

    const populated = await User.findById(user._id).populate('manager', 'name email role').select('-password');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /users/:id — update user (admin only)
router.put('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    const { name, role, managerId, isManagerApprover, password } = req.body;
    const update = { name, role, isManagerApprover, manager: managerId || null };
    if (password) {
      const bcrypt = require('bcryptjs');
      update.password = await bcrypt.hash(password, 10);
    }
    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('manager', 'name email role').select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /users/:id
router.delete('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
