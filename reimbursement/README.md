# ReimburseFlow — Reimbursement Management System

A full-stack expense reimbursement management system built with React + Node.js/Express + MongoDB.

---

## 📁 Project Structure

```
reimbursement/
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Company.js
│   │   ├── Expense.js
│   │   └── ApprovalRule.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── expenses.js
│   │   └── approvalRules.js
│   ├── middleware/
│   │   └── auth.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/
    │   │   └── Layout.js
    │   ├── context/
    │   │   └── AuthContext.js
    │   ├── pages/
    │   │   ├── AuthPage.js
    │   │   ├── Dashboard.js
    │   │   ├── SubmitExpense.js
    │   │   ├── ExpensesPage.js
    │   │   ├── ApprovalPage.js
    │   │   ├── UsersPage.js
    │   │   └── ApprovalRulesPage.js
    │   ├── utils/
    │   │   └── api.js
    │   ├── App.js
    │   ├── index.js
    │   └── index.css
    └── package.json
```

---

## ⚙️ Prerequisites

Make sure the following are installed on your machine:

| Tool | Version | Download |
|------|---------|----------|
| Node.js | v18+ | https://nodejs.org |
| npm | v9+ | Comes with Node.js |
| MongoDB | v6+ | https://www.mongodb.com/try/download/community |

---

## 🚀 Step-by-Step Setup

### Step 1 — Clone / Download the Project

Place the `reimbursement/` folder somewhere on your machine.

---

### Step 2 — Start MongoDB

**On macOS (with Homebrew):**
```bash
brew services start mongodb-community
```

**On Windows:**
- Open Services → Start MongoDB
- Or run: `mongod --dbpath C:\data\db`

**On Linux:**
```bash
sudo systemctl start mongod
```

Verify MongoDB is running:
```bash
mongosh
# Should show a prompt — type `exit` to quit
```

---

### Step 3 — Setup the Backend

```bash
# Navigate to the backend folder
cd reimbursement/backend

# Install dependencies
npm install

# Create your environment file
cp .env.example .env
```

Open `.env` and set your values:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/reimbursement
JWT_SECRET=change_this_to_any_long_random_string
NODE_ENV=development
```

Start the backend server:
```bash
# Development (auto-restarts on changes)
npm run dev

# OR production
npm start
```

You should see:
```
✅ MongoDB connected
🚀 Server running on port 5000
```

---

### Step 4 — Setup the Frontend

Open a **new terminal window**:

```bash
# Navigate to frontend folder
cd reimbursement/frontend

# Install dependencies
npm install

# Start the development server
npm start
```

The app will open at **http://localhost:3000**

---

### Step 5 — First-Time Setup

1. Open **http://localhost:3000**
2. Click **"Create Company"** tab
3. Fill in:
   - Your name (this will be the Admin account)
   - Company name
   - Country (auto-sets your company currency)
   - Email & password
4. Click **"Create Company & Sign Up"**

You'll be logged in as **Admin** automatically.

---

## 👥 Setting Up the Full Workflow

### As Admin — Create Users

1. Go to **User Management** in the sidebar
2. Click **+ Add User**
3. Create a Manager:
   - Role: `manager`
   - Check **IS MANAGER APPROVER** if this manager should approve first
4. Create an Employee:
   - Role: `employee`
   - Assign their manager under "Reports To"
   - Check **IS MANAGER APPROVER** if their manager must approve first

### As Admin — Create Approval Rules

1. Go to **Approval Rules**
2. Click **+ New Rule**
3. Choose a condition type:
   - **Sequential** — e.g. Manager → Finance → Director (in order)
   - **Percentage** — e.g. 60% of approvers must agree
   - **Specific** — e.g. If CFO approves, auto-approved
   - **Hybrid** — 60% OR CFO approves
4. Add approver steps with labels

### As Employee — Submit an Expense

1. Log in with an employee account
2. Click **Submit Expense**
3. Optionally upload a receipt (OCR will auto-fill fields)
4. Fill in amount, currency (any currency supported), category, description
5. Select an approval rule if needed
6. Click **Submit Expense**

### As Manager — Approve Expenses

1. Log in with a manager account
2. Go to **Approvals**
3. You'll see expenses awaiting your action marked **● NOW**
4. Click **Review →** to open the panel
5. Add a comment and click **Approve** or **Reject**

---

## 🔑 Default Test Credentials

After signup, you can log in as Admin. To test multi-role flows:
1. Create a manager account via Admin panel
2. Create an employee account, assign to the manager
3. Open a different browser/incognito window to log in as each role

---

## 🌐 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/signup | Create company + admin |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Get current user |
| GET | /api/auth/countries | Get countries + currencies |

### Users (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/users | List all company users |
| GET | /api/users/managers | List managers |
| POST | /api/users | Create user |
| PUT | /api/users/:id | Update user |
| DELETE | /api/users/:id | Delete user |

### Expenses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/expenses | List expenses (role-filtered) |
| GET | /api/expenses/:id | Get expense detail |
| POST | /api/expenses | Submit expense (multipart) |
| POST | /api/expenses/:id/action | Approve/Reject |
| POST | /api/expenses/:id/override | Admin override |
| POST | /api/expenses/ocr | OCR receipt scan |

### Approval Rules (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/approval-rules | List rules |
| POST | /api/approval-rules | Create rule |
| PUT | /api/approval-rules/:id | Update rule |
| DELETE | /api/approval-rules/:id | Delete rule |

---

## 🔧 External APIs Used

- **Country/Currency data:** https://restcountries.com/v3.1/all?fields=name,currencies
- **Currency conversion:** https://api.exchangerate-api.com/v4/latest/{BASE_CURRENCY}

---

## ✨ Features

- ✅ Company auto-creation on signup with country-based currency
- ✅ Role-based access (Admin / Manager / Employee)
- ✅ Multi-level sequential approval workflows
- ✅ Percentage-based conditional approvals
- ✅ Specific approver auto-approval
- ✅ Hybrid approval rules
- ✅ Manager-first approval (IS MANAGER APPROVER flag)
- ✅ Multi-currency expense submission with auto-conversion
- ✅ Receipt upload with OCR simulation
- ✅ Admin override of any expense
- ✅ Full approval timeline visualization
- ✅ Dashboard with expense analytics
- ✅ Comment/notes on approval actions

---

## 🐛 Troubleshooting

**MongoDB not connecting:**
- Make sure MongoDB is running: `sudo systemctl status mongod`
- Check the MONGO_URI in your `.env` file

**Port already in use:**
- Change `PORT=5001` in `.env` and update the proxy in `frontend/package.json` to `"proxy": "http://localhost:5001"`

**npm install fails:**
- Make sure Node.js v18+ is installed: `node --version`
- Try deleting `node_modules` and `package-lock.json` then run `npm install` again

**Currency API not loading:**
- The restcountries API may have rate limits. The app falls back to USD if unavailable.

---

## 📬 Support

Built for Odoo Reimbursement Management Problem Statement.
