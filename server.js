require("dotenv").config();

const express = require("express");
const path = require("path");
const session = require("express-session");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

// Public client (anon key) - for signup/login
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

// Admin client (service role) - for listing users (server only!)
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE
);

app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "mysecret123",
    resave: false,
    saveUninitialized: false,
  })
);

// Protect pages
function requireLogin(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.redirect("/login.html");
}

/* ---------------- PAGES ---------------- */

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});

app.get("/login.html", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "login.html"));
});

app.get("/register.html", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "register.html"));
});

app.get("/dashboard.html", requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, "views", "dashboard.html"));
});

app.get("/admin.html", requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, "views", "admin.html"));
});

/* ---------------- API ---------------- */

// dashboard welcome text
app.get("/me", (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: "Not logged in" });
  res.json({ email: req.session.user.email });
});

// Register (email + password)
app.post("/register", async (req, res) => {
  const { email, password } = req.body;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) return res.send("Register error: " + error.message);

  // Supabase may require email confirmation (you already did it)
  res.send("Registered! Please confirm email (if required), then login.");
});

// Login
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) return res.send("Login error: " + error.message);

  // Save session
  req.session.user = { id: data.user.id, email: data.user.email };

  return req.session.save(() => {
    res.redirect("/dashboard.html");
  });
});

// Logout
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/login.html");
  });
});

// Admin: list users (emails only)
app.get("/users", requireLogin, async (req, res) => {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers();

  if (error) return res.status(500).json({ error: error.message });

  const users = data.users.map((u) => ({ email: u.email }));
  res.json(users);
});

/* ---------------- START ---------------- */

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});