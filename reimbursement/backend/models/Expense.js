const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },

  amount: { type: Number, required: true },
  currency: { type: String, required: true },
  amountInCompanyCurrency: { type: Number, default: null },
  exchangeRate: { type: Number, default: 1 },

  category: {
    type: String,
    enum: ['travel', 'meals', 'accommodation', 'office_supplies', 'entertainment', 'medical', 'training', 'other'],
    required: true
  },
  description: { type: String, required: true },
  date: { type: Date, required: true },
  receiptUrl: { type: String, default: null },

  ocrData: {
    vendor: String,
    extractedAmount: Number,
    extractedDate: String,
    extractedDescription: String
  },

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'partially_approved'],
    default: 'pending'
  },

  approvalRule: { type: mongoose.Schema.Types.ObjectId, ref: 'ApprovalRule', default: null },

  // Each approver's action in the chain
  approvalSteps: [
    {
      approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      order: Number,
      label: String,
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      comment: String,
      actionAt: Date
    }
  ],

  // Manager-first approval (isManagerApprover flag)
  managerApprovalStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'skipped'],
    default: 'skipped'
  },
  managerComment: String,
  managerActionAt: Date,

  currentStepIndex: { type: Number, default: 0 },
  rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  rejectionComment: String,

  // Final approval tracking — who approved and when
  finalApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  finalApprovedAt: { type: Date, default: null },
  // Admin override tracking
  overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  overrideAction: { type: String, default: null },
  overrideComment: String,
  overrideAt: { type: Date, default: null },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

expenseSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Expense', expenseSchema);
