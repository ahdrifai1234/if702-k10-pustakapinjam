require("dotenv").config();
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const { pool } = require("./config/db");
const { ok, fail } = require("./utils/response");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");
const authRoutes = require("./modules/auth/auth.routes");
const categoriesRoutes = require("./modules/books/categories.routes");
const booksRoutes = require("./modules/books/books.routes");
const loansRoutes = require("./modules/loans/loans.routes");
const finesRoutes = require("./modules/fines/fines.routes");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    return ok(
      res,
      {
        status: "ok",
        database: "connected",
        node_version: process.version,
        timestamp: new Date().toISOString(),
      },
      "Server dan database beroperasi normal",
    );
  } catch (err) {
    console.error("[HEALTH CHECK ERROR]", err.message);
    return fail(res, "Koneksi database gagal", 500);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/books", booksRoutes);
app.use("/api/loans", loansRoutes);
app.use("/api/fines", finesRoutes);
app.use("/api/settings", require("./modules/settings/settings.routes"));
app.use("/api/users", require("./modules/users/users.routes"));
app.use("/api/reports", require("./modules/reports/reports.routes"));

app.use("/api/*", notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, () => {
    console.log(`PustakaPinjam berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
