const express = require('express');
const router = express.Router();
const ApprovalRule = require('../models/ApprovalRule');
const { auth, requireRole } = require('../middleware/auth');

// Get all rules for company
router.get('/', auth, async (req, res) => {
  try {
    const rules = await ApprovalRule.find({ company: req.user.company._id })
      .populate('approverSteps.approver', 'name email role')
      .populate('specificApproverId', 'name email');
    res.json(rules);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create rule (admin only)
router.post('/', auth, requireRole('admin'), async (req, res) => {
  try {
    const { name, approverSteps, conditionType, percentageThreshold, specificApproverId } = req.body;
    const rule = await ApprovalRule.create({
      company: req.user.company._id,
      name, approverSteps, conditionType,
      percentageThreshold: percentageThreshold || null,
      specificApproverId: specificApproverId || null
    });
    const populated = await ApprovalRule.findById(rule._id)
      .populate('approverSteps.approver', 'name email role')
      .populate('specificApproverId', 'name email');
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update rule
router.put('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    const rule = await ApprovalRule.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('approverSteps.approver', 'name email role')
      .populate('specificApproverId', 'name email');
    res.json(rule);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete rule
router.delete('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    await ApprovalRule.findByIdAndDelete(req.params.id);
    res.json({ message: 'Rule deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
