const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const axios = require('axios');
const User = require('../models/User');
const Company = require('../models/Company');
const { auth } = require('../middleware/auth');

// Signup - creates company + admin
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, companyName, country } = req.body;
    if (!name || !email || !password || !companyName || !country)
      return res.status(400).json({ message: 'All fields required' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    // Get currency for country
    let currency = 'USD';
    try {
      const { data } = await axios.get('https://restcountries.com/v3.1/all?fields=name,currencies', { timeout: 5000 });
      const found = data.find(c =>
        c.name?.common?.toLowerCase() === country.toLowerCase() ||
        c.name?.official?.toLowerCase() === country.toLowerCase()
      );
      if (found && found.currencies) {
        currency = Object.keys(found.currencies)[0];
      }
    } catch (_) { /* fallback to USD */ }

    const company = await Company.create({ name: companyName, country, currency });
    const user = await User.create({ name, email, password, role: 'admin', company: company._id });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, company }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).populate('company');
    if (!user || !(await user.comparePassword(password)))
      return res.status(400).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, company: user.company, manager: user.manager, isManagerApprover: user.isManagerApprover }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get current user
router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.user._id).populate('company').populate('manager', 'name email');
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, company: user.company, manager: user.manager, isManagerApprover: user.isManagerApprover });
});

// Get countries list
router.get('/countries', async (req, res) => {
  try {
    const { data } = await axios.get('https://restcountries.com/v3.1/all?fields=name,currencies', { timeout: 8000 });
    const countries = data
      .filter(c => c.name?.common && c.currencies)
      .map(c => ({
        name: c.name.common,
        currency: Object.keys(c.currencies)[0],
        currencyName: Object.values(c.currencies)[0]?.name || ''
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json(countries);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch countries' });
  }
});

module.exports = router;
