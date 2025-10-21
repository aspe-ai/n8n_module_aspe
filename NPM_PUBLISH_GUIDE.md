# Publishing to npm - Complete Guide

## 🚀 **Step 1: Create npm Account (if needed)**
1. Go to [npmjs.com](https://npmjs.com)
2. Sign up for a free account
3. Verify your email

## 🔐 **Step 2: Login to npm**
```bash
npm login
```
Enter your npm credentials when prompted.

## 📦 **Step 3: Publish the Package**
```bash
# Make sure you're logged in
npm whoami

# Publish the package
npm publish
```

## ✅ **Step 4: Install in n8n**
Once published, you can install it in n8n:

### **Via n8n UI:**
1. Go to **Settings** → **Community Nodes**
2. Click **Install a community node**
3. Search for `n8n-nodes-aspe-ai`
4. Click **Install**

### **Via Command Line:**
```bash
# In your n8n directory
npm install n8n-nodes-aspe-ai
```

## 🔄 **Step 5: Update Package (for future updates)**
```bash
# Update version in package.json
npm version patch  # or minor, major

# Publish new version
npm publish
```

## 📋 **Pre-Publish Checklist**

- [x] Package name is unique (`n8n-nodes-aspe-ai`)
- [x] Description is clear
- [x] Author information is complete
- [x] Repository URL is correct
- [x] Files are built (`dist` folder)
- [x] Linting passes
- [x] Keywords are relevant

## 🎯 **Your Package Details**

- **Name**: `n8n-nodes-aspe-ai`
- **Version**: `0.1.0`
- **Description**: n8n community node package for ASPE.ai operations automation
- **Author**: ASPE.ai (team@aspe.ai)
- **Repository**: https://github.com/aspe-ai/n8n-nodes-aspe.git

## 🚀 **Ready to Publish!**

Your package is ready for npm publishing. Just run:
```bash
npm login
npm publish
```

Then install it in n8n via the Community Nodes interface!
