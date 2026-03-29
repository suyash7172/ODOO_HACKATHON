const mongoose = require('mongoose');

// approverSteps: ordered list of approvers
// conditionType: 'sequential' | 'percentage' | 'specific' | 'hybrid'
// percentageThreshold: e.g. 60 (%)
// specificApproverId: user who, if approves, auto-approves expense

const approvalRuleSchema = new mongoose.Schema({
  company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
  name: { type: String, required: true },
  approverSteps: [
    {
      order: Number,
      approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      label: String // e.g. 'Finance', 'Director'
    }
  ],
  conditionType: {
    type: String,
    enum: ['sequential', 'percentage', 'specific', 'hybrid'],
    default: 'sequential'
  },
  percentageThreshold: { type: Number, default: null },
  specificApproverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ApprovalRule', approvalRuleSchema);
