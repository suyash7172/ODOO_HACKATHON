const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const axios = require('axios');
const Expense = require('../models/Expense');
const User = require('../models/User');
const ApprovalRule = require('../models/ApprovalRule');
const { auth, requireRole } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Approver roles — these roles can appear in approval chains
const APPROVER_ROLES = ['admin', 'manager', 'cfo', 'finance', 'director'];

// Evaluate whether the rule condition has been met
async function evaluateApprovalCondition(expense, rule) {
  if (!rule) return null;
  const steps = expense.approvalSteps;
  const total = steps.length;
  const approved = steps.filter(s => s.status === 'approved').length;
  const rejected = steps.filter(s => s.status === 'rejected').length;

  if (rule.conditionType === 'sequential') {
    return null; // handled step-by-step
  }

  if (rule.conditionType === 'percentage') {
    const pct = (approved / total) * 100;
    if (pct >= rule.percentageThreshold) return 'approved';
    if ((rejected / total) * 100 > (100 - rule.percentageThreshold)) return 'rejected';
    return null;
  }

  if (rule.conditionType === 'specific') {
    const specificStep = steps.find(s => s.approver.toString() === rule.specificApproverId?.toString());
    if (specificStep?.status === 'approved') return 'approved';
    if (specificStep?.status === 'rejected') return 'rejected';
    return null;
  }

  if (rule.conditionType === 'hybrid') {
    const specificStep = steps.find(s => s.approver.toString() === rule.specificApproverId?.toString());
    if (specificStep?.status === 'approved') return 'approved';
    const pct = (approved / total) * 100;
    if (pct >= rule.percentageThreshold) return 'approved';
    if (specificStep?.status === 'rejected' && (rejected / total) * 100 > (100 - rule.percentageThreshold)) return 'rejected';
    return null;
  }

  return null;
}

// GET /expenses — role-filtered list
router.get('/', auth, async (req, res) => {
  try {
    let query = { company: req.user.company._id };

    if (req.user.role === 'employee') {
      query.employee = req.user._id;
    } else if (req.user.role === 'manager') {
      const subordinates = await User.find({ company: req.user.company._id, manager: req.user._id }).select('_id');
      const subIds = subordinates.map(u => u._id);
      query.$or = [
        { 'approvalSteps.approver': req.user._id },
        { employee: { $in: subIds } }
      ];
    } else if (['finance', 'cfo', 'director'].includes(req.user.role)) {
      // These roles only see expenses where they are an approver
      query['approvalSteps.approver'] = req.user._id;
    }
    // admin sees all

    const expenses = await Expense.find(query)
      .populate('employee', 'name email role')
      .populate('approvalSteps.approver', 'name email role')
      .populate('approvalRule', 'name conditionType percentageThreshold')
      .populate('finalApprovedBy', 'name email role')
      .populate('rejectedBy', 'name email role')
      .populate('overriddenBy', 'name email role')
      .sort({ createdAt: -1 });

    res.json(expenses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /expenses/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id)
      .populate('employee', 'name email manager isManagerApprover role')
      .populate('approvalSteps.approver', 'name email role')
      .populate('approvalRule')
      .populate('finalApprovedBy', 'name email role')
      .populate('rejectedBy', 'name email role')
      .populate('overriddenBy', 'name email role');
    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    res.json(expense);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /expenses — submit (employee or admin)
router.post('/', auth, requireRole('employee', 'admin'), upload.single('receipt'), async (req, res) => {
  try {
    const { amount, currency, category, description, date, approvalRuleId } = req.body;

    const companyCurrency = req.user.company.currency;
    let amountInCompanyCurrency = parseFloat(amount);
    let exchangeRate = 1;

    if (currency !== companyCurrency) {
      try {
        const { data } = await axios.get(`https://api.exchangerate-api.com/v4/latest/${currency}`, { timeout: 5000 });
        exchangeRate = data.rates[companyCurrency] || 1;
        amountInCompanyCurrency = parseFloat(amount) * exchangeRate;
      } catch (_) {}
    }

    const employee = await User.findById(req.user._id);
    let approvalSteps = [];
    let approvalRule = null;
    let managerApprovalStatus = 'skipped';

    if (employee.manager && employee.isManagerApprover) {
      managerApprovalStatus = 'pending';
    }

    if (approvalRuleId) {
      approvalRule = await ApprovalRule.findById(approvalRuleId);
      if (approvalRule) {
        approvalSteps = approvalRule.approverSteps.map(step => ({
          approver: step.approver,
          order: step.order,
          label: step.label,
          status: 'pending'
        }));
      }
    }

    const expense = await Expense.create({
      employee: req.user._id,
      company: req.user.company._id,
      amount: parseFloat(amount),
      currency,
      amountInCompanyCurrency,
      exchangeRate,
      category,
      description,
      date: new Date(date),
      receiptUrl: req.file ? `/uploads/${req.file.filename}` : null,
      approvalRule: approvalRuleId || null,
      approvalSteps,
      managerApprovalStatus,
      currentStepIndex: 0,
      status: 'pending'
    });

    res.status(201).json(expense);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /expenses/:id/action — approve or reject
router.post('/:id/action', auth, async (req, res) => {
  try {
    const { action, comment } = req.body;
    const expense = await Expense.findById(req.params.id).populate('approvalRule');
    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    if (expense.status !== 'pending') return res.status(400).json({ message: 'Expense already processed' });

    const userId = req.user._id.toString();
    const employeeData = await User.findById(expense.employee);
    const isManagerOfEmployee = employeeData.manager?.toString() === userId;
    const isManagerApprovalPending = expense.managerApprovalStatus === 'pending' && isManagerOfEmployee;

    if (isManagerApprovalPending) {
      expense.managerApprovalStatus = action === 'approve' ? 'approved' : 'rejected';
      expense.managerComment = comment;
      expense.managerActionAt = new Date();

      if (action === 'reject') {
        expense.status = 'rejected';
        expense.rejectedBy = req.user._id;
        expense.rejectionComment = comment;
      } else if (expense.approvalSteps.length === 0) {
        expense.status = 'approved';
        expense.finalApprovedBy = req.user._id;
        expense.finalApprovedAt = new Date();
      }
    } else {
      if (expense.managerApprovalStatus === 'pending') {
        return res.status(403).json({ message: 'Manager must approve first' });
      }

      const currentStep = expense.approvalSteps[expense.currentStepIndex];
      if (!currentStep) return res.status(400).json({ message: 'No pending step' });

      if (currentStep.approver.toString() !== userId && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Not your turn to approve' });
      }

      currentStep.status = action === 'approve' ? 'approved' : 'rejected';
      currentStep.comment = comment;
      currentStep.actionAt = new Date();

      if (action === 'reject') {
        const rule = expense.approvalRule;
        if (rule && rule.conditionType !== 'sequential') {
          const result = await evaluateApprovalCondition(expense, rule);
          if (result === 'rejected') {
            expense.status = 'rejected';
            expense.rejectedBy = req.user._id;
            expense.rejectionComment = comment;
          }
        } else {
          expense.status = 'rejected';
          expense.rejectedBy = req.user._id;
          expense.rejectionComment = comment;
        }
      } else {
        const rule = expense.approvalRule;
        if (rule) {
          const result = await evaluateApprovalCondition(expense, rule);
          if (result === 'approved') {
            expense.status = 'approved';
            expense.finalApprovedBy = req.user._id;
            expense.finalApprovedAt = new Date();
          } else if (result === 'rejected') {
            expense.status = 'rejected';
            expense.rejectedBy = req.user._id;
            expense.rejectionComment = comment;
          } else {
            if (rule.conditionType === 'sequential') {
              if (expense.currentStepIndex < expense.approvalSteps.length - 1) {
                expense.currentStepIndex += 1;
              } else {
                expense.status = 'approved';
                expense.finalApprovedBy = req.user._id;
                expense.finalApprovedAt = new Date();
              }
            }
          }
        } else {
          expense.status = 'approved';
          expense.finalApprovedBy = req.user._id;
          expense.finalApprovedAt = new Date();
        }
      }
    }

    await expense.save();

    const updated = await Expense.findById(expense._id)
      .populate('employee', 'name email role')
      .populate('approvalSteps.approver', 'name email role')
      .populate('approvalRule')
      .populate('finalApprovedBy', 'name email role')
      .populate('rejectedBy', 'name email role');
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /expenses/:id/override — admin only
router.post('/:id/override', auth, requireRole('admin'), async (req, res) => {
  try {
    const { action, comment } = req.body;
    const update = {
      status: action === 'approve' ? 'approved' : 'rejected',
      overriddenBy: req.user._id,
      overrideAction: action,
      overrideComment: comment,
      overrideAt: new Date()
    };
    if (action === 'approve') {
      update.finalApprovedBy = req.user._id;
      update.finalApprovedAt = new Date();
    } else {
      update.rejectedBy = req.user._id;
      update.rejectionComment = comment;
    }
    const expense = await Expense.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('employee', 'name email role')
      .populate('approvalSteps.approver', 'name email role')
      .populate('finalApprovedBy', 'name email role')
      .populate('rejectedBy', 'name email role')
      .populate('overriddenBy', 'name email role');
    res.json(expense);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /expenses/ocr
router.post('/ocr', auth, upload.single('receipt'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const ocrData = {
      vendor: 'Restaurant / Vendor Name',
      extractedAmount: Math.floor(Math.random() * 5000) + 100,
      extractedDate: new Date().toISOString().split('T')[0],
      extractedDescription: 'Business meal expense',
      receiptUrl: `/uploads/${req.file.filename}`
    };
    res.json(ocrData);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
