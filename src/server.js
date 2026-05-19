import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 10000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "2Friends backend is live 🚀",
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    app: "2Friends Backend",
  });
});

app.get("/products", (req, res) => {
  res.json([
    {
      id: "1",
      title: "Wireless AirPods",
      price: 2499,
      image: "https://via.placeholder.com/300",
      category: "AirPods",
    },
    {
      id: "2",
      title: "Gaming Cooling Fan",
      price: 1999,
      image: "https://via.placeholder.com/300",
      category: "Gaming Accessories",
    },
    {
      id: "3",
      title: "Smart Watch",
      price: 3499,
      image: "https://via.placeholder.com/300",
      category: "Watches",
    },
  ]);
});

app.post("/orders", (req, res) => {
  const order = req.body;

  res.status(201).json({
    success: true,
    message: "Order received successfully",
    order,
  });
});

app.listen(PORT, () => {
  console.log(`2Friends backend running on port ${PORT}`);
});
