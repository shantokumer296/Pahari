import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { Profile, FoodItem, Order, ContactMessage, OrderStatus } from "./src/types";
import { createClient } from "@supabase/supabase-js";

// Load Environment Variables
dotenv.config();

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "0000";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "PahariRestora-2120";

// Initialize Supabase client if keys are available
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

const useSupabase = !!(supabaseUrl && supabaseServiceKey && !supabaseServiceKey.startsWith("YOUR_"));
const supabase = useSupabase ? createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
}) : null;

if (useSupabase) {
  console.log("🟢 Connected to Supabase Database mode.");
} else {
  console.log("🟡 IN-MEMORY STORAGE MODE: Running purely in server memory.");
}

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 15);

// Seed Food Items
const SEED_FOOD_ITEMS: FoodItem[] = [
  {
    id: "seed-1",
    name: "Chicken Kacchi Biryani",
    description: "Aromatic basmati rice slow-cooked with tender marinated chicken, potato, and direct hillside spices.",
    price: 240,
    category: "Rice & Curry",
    imageUrl: "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-2",
    name: "Spicy Beef Bhuna",
    description: "Tender chunks of beef dry-cooked with thick caramelized onions, ginger, garlic, and special Pahari hot peppers.",
    price: 290,
    category: "Main Course",
    imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-3",
    name: "Smoky Chicken Grilled Platter",
    description: "Full quarter chicken marinated in local herbs, charred to charcoal perfection, served with house salad and mint sauce.",
    price: 320,
    category: "Grilled",
    imageUrl: "https://images.unsplash.com/photo-1598515214211-89d3e73ae83b?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-4",
    name: "Traditional Pahari Bamboo Chicken",
    description: "Exquisite tribal delicacy - chicken pieces stuffed in raw bamboo shoots with hill herbs and slow-cooked over firewood.",
    price: 380,
    category: "Bangladeshi Specials",
    imageUrl: "https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-5",
    name: "Pahari Ruhi Fish Fry",
    description: "Fresh river Ruhi fish coated in crispy turmeric-chili crust, shallow fried with mustard oil and green chilies.",
    price: 220,
    category: "Bangladeshi Specials",
    imageUrl: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-6",
    name: "Butter Paratha with Egg Bhurji",
    description: "Multi-layered crispy paratha pan-fried in pure ghee, served with double egg scrambled with spices.",
    price: 90,
    category: "Snacks",
    imageUrl: "https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-7",
    name: "Chilled Sweet Mango Lassi",
    description: "Thick creamy yogurt blended with sweet ripe mangoes and saffron essence.",
    price: 80,
    category: "Drinks",
    imageUrl: "https://images.unsplash.com/photo-1571115177098-24ec4209e548?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-8",
    name: "Hill Country Lemon Sherbet",
    description: "Freshly squeezed hill lime juice served with mint, black salt, and absolute cold splash.",
    price: 50,
    category: "Drinks",
    imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=600",
    isAvailable: true,
    createdAt: new Date().toISOString()
  }
];

// Memory DB Fallback Interface
interface Database {
  profiles: Profile[];
  foodItems: FoodItem[];
  orders: Order[];
  contactMessages: ContactMessage[];
  otps: { [email: string]: { code: string; expires: number; profileData: any } };
  sessions: { [token: string]: string }; // token -> userId
  adminSessions: { [token: string]: boolean }; // token -> isLoggedIn
  passwords: { [email: string]: string }; // stored only for in-memory fallback auth
}

let db: Database = {
  profiles: [],
  foodItems: SEED_FOOD_ITEMS,
  orders: [],
  contactMessages: [],
  otps: {},
  sessions: {},
  adminSessions: {},
  passwords: {}
};

// --- DATA ACCESS LAYER (Supabase with In-Memory fallback) ---
const DB = {
  profiles: {
    async findByEmail(email: string): Promise<Profile | null> {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("email", email.toLowerCase())
          .maybeSingle();
        if (error) {
          console.error("Supabase profiles.findByEmail error:", error);
          throw error;
        }
        if (!data) return null;
        return {
          id: data.id,
          name: data.name,
          email: data.email,
          mobile: data.mobile,
          emailVerified: data.email_verified ?? false,
          isBanned: data.is_banned ?? false,
          createdAt: data.created_at
        };
      }
      return db.profiles.find(p => p.email.toLowerCase() === email.toLowerCase()) || null;
    },
    async findById(id: string): Promise<Profile | null> {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (error) {
          console.error("Supabase profiles.findById error:", error);
          throw error;
        }
        if (!data) return null;
        return {
          id: data.id,
          name: data.name,
          email: data.email,
          mobile: data.mobile,
          emailVerified: data.email_verified ?? false,
          isBanned: data.is_banned ?? false,
          createdAt: data.created_at
        };
      }
      return db.profiles.find(p => p.id === id) || null;
    },
    async insert(profile: Profile): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("profiles")
          .insert({
            id: profile.id,
            name: profile.name,
            email: profile.email.toLowerCase(),
            mobile: profile.mobile,
            email_verified: profile.emailVerified,
            is_banned: profile.isBanned,
            created_at: profile.createdAt
          });
        if (error) {
          console.error("Supabase profiles.insert error:", error);
          throw error;
        }
        return;
      }
      db.profiles.push(profile);
    },
    async updateBanStatus(id: string, isBanned: boolean): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("profiles")
          .update({ is_banned: isBanned })
          .eq("id", id);
        if (error) {
          console.error("Supabase profiles.updateBanStatus error:", error);
          throw error;
        }
        return;
      }
      const u = db.profiles.find(p => p.id === id);
      if (u) u.isBanned = isBanned;
    },
    async delete(id: string): Promise<void> {
      if (supabase) {
        try {
          const { error: authError } = await supabase.auth.admin.deleteUser(id);
          if (authError) {
            console.error("Supabase auth.admin.deleteUser error (usually ignorable on manual/unverified profiles):", authError);
          }
        } catch (e) {
          console.error("Supabase auth admin delete bypass:", e);
        }
        const { error } = await supabase
          .from("profiles")
          .delete()
          .eq("id", id);
        if (error) {
          console.error("Supabase profiles.delete error:", error);
          throw error;
        }
        return;
      }
      const index = db.profiles.findIndex(p => p.id === id);
      if (index !== -1) db.profiles.splice(index, 1);
    },
    async getAll(): Promise<Profile[]> {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) {
          console.error("Supabase profiles.getAll error:", error);
          throw error;
        }
        return (data || []).map(row => ({
          id: row.id,
          name: row.name,
          email: row.email,
          mobile: row.mobile,
          emailVerified: row.email_verified ?? false,
          isBanned: row.is_banned ?? false,
          createdAt: row.created_at
        }));
      }
      return db.profiles;
    }
  },

  foodItems: {
    async getAll(onlyAvailable = false): Promise<FoodItem[]> {
      if (supabase) {
        let query = supabase.from("food_items").select("*");
        if (onlyAvailable) {
          query = query.eq("is_available", true);
        }
        const { data, error } = await query.order("created_at", { ascending: true });
        if (error) {
          console.error("Supabase foodItems.getAll error:", error);
          throw error;
        }
        return (data || []).map(row => ({
          id: row.id,
          name: row.name,
          description: row.description || "",
          price: Number(row.price),
          category: row.category,
          imageUrl: row.image_url || "",
          isAvailable: row.is_available ?? true,
          createdAt: row.created_at
        }));
      }
      return onlyAvailable ? db.foodItems.filter(i => i.isAvailable) : db.foodItems;
    },
    async findById(id: string): Promise<FoodItem | null> {
      if (supabase) {
        const { data, error } = await supabase
          .from("food_items")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (error) {
          console.error("Supabase foodItems.findById error:", error);
          throw error;
        }
        if (!data) return null;
        return {
          id: data.id,
          name: data.name,
          description: data.description || "",
          price: Number(data.price),
          category: data.category,
          imageUrl: data.image_url || "",
          isAvailable: data.is_available ?? true,
          createdAt: data.created_at
        };
      }
      return db.foodItems.find(i => i.id === id) || null;
    },
    async insert(item: FoodItem): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("food_items")
          .insert({
            name: item.name,
            description: item.description,
            price: item.price,
            category: item.category,
            image_url: item.imageUrl,
            is_available: item.isAvailable,
            created_at: item.createdAt
          });
        if (error) {
          console.error("Supabase foodItems.insert error:", error);
          throw error;
        }
        return;
      }
      db.foodItems.push(item);
    },
    async update(id: string, updateData: Partial<FoodItem>): Promise<FoodItem> {
      if (supabase) {
        const mappedData: any = {};
        if (updateData.name !== undefined) mappedData.name = updateData.name;
        if (updateData.description !== undefined) mappedData.description = updateData.description;
        if (updateData.price !== undefined) mappedData.price = updateData.price;
        if (updateData.category !== undefined) mappedData.category = updateData.category;
        if (updateData.imageUrl !== undefined) mappedData.image_url = updateData.imageUrl;
        if (updateData.isAvailable !== undefined) mappedData.is_available = updateData.isAvailable;

        const { data, error } = await supabase
          .from("food_items")
          .update(mappedData)
          .eq("id", id)
          .select()
          .single();
        if (error) {
          console.error("Supabase foodItems.update error:", error);
          throw error;
        }
        return {
          id: data.id,
          name: data.name,
          description: data.description || "",
          price: Number(data.price),
          category: data.category,
          imageUrl: data.image_url || "",
          isAvailable: data.is_available ?? true,
          createdAt: data.created_at
        };
      }
      const index = db.foodItems.findIndex(i => i.id === id);
      if (index === -1) throw new Error("Food item not found");
      db.foodItems[index] = { ...db.foodItems[index], ...updateData };
      return db.foodItems[index];
    },
    async delete(id: string): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("food_items")
          .delete()
          .eq("id", id);
        if (error) {
          console.error("Supabase foodItems.delete error:", error);
          throw error;
        }
        return;
      }
      const index = db.foodItems.findIndex(i => i.id === id);
      if (index !== -1) db.foodItems.splice(index, 1);
    }
  },

  orders: {
    async getAll(): Promise<Order[]> {
      if (supabase) {
        const { data, error } = await supabase
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) {
          console.error("Supabase orders.getAll error:", error);
          throw error;
        }
        return (data || []).map(row => ({
          id: row.id,
          userId: row.user_id,
          userName: row.user_name || "",
          userEmail: row.user_email || "",
          userMobile: row.user_mobile || "",
          items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items,
          totalAmount: Number(row.total_amount),
          deliveryAddress: row.delivery_address || "",
          status: row.status as OrderStatus,
          adminResponse: row.admin_response,
          createdAt: row.created_at
        }));
      }
      return db.orders;
    },
    async getByUserId(userId: string): Promise<Order[]> {
      if (supabase) {
        const { data, error } = await supabase
          .from("orders")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });
        if (error) {
          console.error("Supabase orders.getByUserId error:", error);
          throw error;
        }
        return (data || []).map(row => ({
          id: row.id,
          userId: row.user_id,
          userName: row.user_name || "",
          userEmail: row.user_email || "",
          userMobile: row.user_mobile || "",
          items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items,
          totalAmount: Number(row.total_amount),
          deliveryAddress: row.delivery_address || "",
          status: row.status as OrderStatus,
          adminResponse: row.admin_response,
          createdAt: row.created_at
        }));
      }
      return db.orders.filter(o => o.userId === userId);
    },
    async insert(order: Order): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("orders")
          .insert({
            user_id: order.userId,
            user_name: order.userName,
            user_email: order.userEmail,
            user_mobile: order.userMobile,
            items: order.items,
            total_amount: order.totalAmount,
            delivery_address: order.deliveryAddress,
            status: order.status,
            admin_response: order.adminResponse,
            created_at: order.createdAt
          });
        if (error) {
          console.error("Supabase orders.insert error:", error);
          throw error;
        }
        return;
      }
      db.orders.unshift(order);
    },
    async updateStatusAndResponse(id: string, status?: string, adminResponse?: string): Promise<Order> {
      if (supabase) {
        const mappedData: any = {};
        if (status) mappedData.status = status;
        if (adminResponse !== undefined) mappedData.admin_response = adminResponse;

        const { data, error } = await supabase
          .from("orders")
          .update(mappedData)
          .eq("id", id)
          .select()
          .single();
        if (error) {
          console.error("Supabase orders.updateStatusAndResponse error:", error);
          throw error;
        }
        return {
          id: data.id,
          userId: data.user_id,
          userName: data.user_name || "",
          userEmail: data.user_email || "",
          userMobile: data.user_mobile || "",
          items: typeof data.items === 'string' ? JSON.parse(data.items) : data.items,
          totalAmount: Number(data.total_amount),
          deliveryAddress: data.delivery_address || "",
          status: data.status as OrderStatus,
          adminResponse: data.admin_response,
          createdAt: data.created_at
        };
      }
      const order = db.orders.find(o => o.id === id);
      if (!order) throw new Error("Order not found");
      if (status) order.status = status as OrderStatus;
      if (adminResponse !== undefined) order.adminResponse = adminResponse;
      return order;
    },
    async delete(id: string): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("orders")
          .delete()
          .eq("id", id);
        if (error) {
          console.error("Supabase orders.delete error:", error);
          throw error;
        }
        return;
      }
      const index = db.orders.findIndex(o => o.id === id);
      if (index !== -1) db.orders.splice(index, 1);
    },
    async deleteByUserId(userId: string): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("orders")
          .delete()
          .eq("user_id", userId);
        if (error) {
          console.error("Supabase orders.deleteByUserId error:", error);
          throw error;
        }
        return;
      }
      db.orders = db.orders.filter(o => o.userId !== userId);
    }
  },
  contactMessages: {
    async getAll(): Promise<ContactMessage[]> {
      if (supabase) {
        const { data, error } = await supabase
          .from("contact_messages")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) {
          console.error("Supabase contactMessages.getAll error:", error);
          throw error;
        }
        return (data || []).map(row => ({
          id: row.id,
          name: row.name,
          email: row.email,
          mobile: row.mobile || undefined,
          message: row.message,
          adminResponse: row.admin_response,
          createdAt: row.created_at
        }));
      }
      return db.contactMessages;
    },
    async insert(msg: ContactMessage): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("contact_messages")
          .insert({
            name: msg.name,
            email: msg.email,
            mobile: msg.mobile,
            message: msg.message,
            admin_response: msg.adminResponse,
            created_at: msg.createdAt
          });
        if (error) {
          console.error("Supabase contactMessages.insert error:", error);
          throw error;
        }
        return;
      }
      db.contactMessages.push(msg);
    },
    async updateResponse(id: string, adminResponse: string): Promise<ContactMessage> {
      if (supabase) {
        const { data, error } = await supabase
          .from("contact_messages")
          .update({ admin_response: adminResponse })
          .eq("id", id)
          .select()
          .single();
        if (error) {
          console.error("Supabase contactMessages.updateResponse error:", error);
          throw error;
        }
        return {
          id: data.id,
          name: data.name,
          email: data.email,
          mobile: data.mobile || undefined,
          message: data.message,
          adminResponse: data.admin_response,
          createdAt: data.created_at
        };
      }
      const msg = db.contactMessages.find(m => m.id === id);
      if (!msg) throw new Error("Message not found");
      msg.adminResponse = adminResponse;
      return msg;
    },
    async delete(id: string): Promise<void> {
      if (supabase) {
        const { error } = await supabase
          .from("contact_messages")
          .delete()
          .eq("id", id);
        if (error) {
          console.error("Supabase contactMessages.delete error:", error);
          throw error;
        }
        return;
      }
      const index = db.contactMessages.findIndex(m => m.id === id);
      if (index !== -1) db.contactMessages.splice(index, 1);
    }
  },

  otps: {
    async get(email: string): Promise<any | null> {
      return db.otps[email.toLowerCase()] || null;
    },
    async set(email: string, code: string, expires: number, profileData: any): Promise<void> {
      db.otps[email.toLowerCase()] = { code, expires, profileData };
    },
    async delete(email: string): Promise<void> {
      delete db.otps[email.toLowerCase()];
    }
  },

  passwords: {
    async get(email: string): Promise<string | null> {
      return db.passwords[email.toLowerCase()] || null;
    },
    async set(email: string, password: string): Promise<void> {
      db.passwords[email.toLowerCase()] = password;
    },
    async delete(email: string): Promise<void> {
      delete db.passwords[email.toLowerCase()];
    }
  },

  sessions: {
    async get(token: string): Promise<string | null> {
      return db.sessions[token] || null;
    },
    async create(token: string, userId: string): Promise<void> {
      db.sessions[token] = userId;
    },
    async delete(token: string): Promise<void> {
      delete db.sessions[token];
    },
    async deleteByUserId(userId: string): Promise<void> {
      Object.keys(db.sessions).forEach(t => {
        if (db.sessions[t] === userId) {
          delete db.sessions[t];
        }
      });
    }
  },

  adminSessions: {
    async create(token: string): Promise<void> {
      db.adminSessions[token] = true;
    },
    async check(token: string): Promise<boolean> {
      return !!db.adminSessions[token];
    },
    async delete(token: string): Promise<void> {
      delete db.adminSessions[token];
    }
  }
};

// Seed database if empty and using Supabase
async function seedDatabaseIfEmpty() {
  if (supabase) {
    try {
      const { count, error } = await supabase
        .from("food_items")
        .select("*", { count: "exact", head: true });
      
      if (error) {
        console.error("Failed to check if database is seeded:", error);
        return;
      }

      if (count === 0) {
        console.log("🌱 Database is empty. Seeding popular dishes...");
        for (const item of SEED_FOOD_ITEMS) {
          const { error: insertError } = await supabase
            .from("food_items")
            .insert({
              name: item.name,
              description: item.description,
              price: item.price,
              category: item.category,
              image_url: item.imageUrl,
              is_available: item.isAvailable
            });
          if (insertError) {
            console.error(`Failed to seed item ${item.name}:`, insertError);
          }
        }
        console.log("🌱 Seeding completed!");
      }
    } catch (err) {
      console.error("Database seeding check failed:", err);
    }
  }
}

// --- SERVER IMPLEMENTATION ---
async function startServer() {
  const app = express();
  app.use(express.json());

  // Seed DB if empty and using Supabase
  await seedDatabaseIfEmpty();

  // --- AUTH MIDDLEWARE ---
  const getUserIdFromReq = async (req: express.Request): Promise<string | null> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.split(" ")[1];
    return await DB.sessions.get(token);
  };

  const requireAuth = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    try {
      const userId = await getUserIdFromReq(req);
      if (!userId) {
        res.status(401).json({ error: "Please sign in to proceed." });
        return;
      }
      const profile = await DB.profiles.findById(userId);
      if (!profile) {
        res.status(401).json({ error: "Profile not found." });
        return;
      }
      if (profile.isBanned) {
        res.status(403).json({ error: "Your account has been suspended. Please contact support." });
        return;
      }
      (req as any).userId = userId;
      (req as any).user = profile;
      next();
    } catch (err) {
      console.error("requireAuth failure:", err);
      res.status(500).json({ error: "Internal security authorization failure." });
    }
  };

  const requireAdmin = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({ error: "Unauthorized access." });
        return;
      }
      const token = authHeader.split(" ")[1];
      const isValid = await DB.adminSessions.check(token);
      if (!isValid) {
        res.status(401).json({ error: "Invalid admin session." });
        return;
      }
      next();
    } catch (err) {
      console.error("requireAdmin failure:", err);
      res.status(500).json({ error: "Internal administrative validation failure." });
    }
  };

  // --- API ROUTES ---

  // Connection Status endpoint for developer UI
  app.get("/api/supabase-status", (req, res) => {
    res.json({
      isEnabled: useSupabase,
      url: useSupabase ? supabaseUrl : null
    });
  });

  // Auth: Signup
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { name, email, mobile, password } = req.body;
      if (!name || !email || !mobile || !password) {
        res.status(400).json({ error: "All fields are required." });
        return;
      }

      const existingUser = await DB.profiles.findByEmail(email);
      if (existingUser) {
        res.status(400).json({ error: "Email is already registered." });
        return;
      }

      if (supabase) {
        // Supabase Real Auth Signup (sends real email verification automatically if enabled)
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        });
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }

        // Store profile metadata temporarily in OTP store so we can persist on verify success
        await DB.otps.set(email, "supabase_otp", Date.now() + 10 * 60 * 1000, { name, email, mobile, password });

        res.json({
          success: true,
          message: "Verification code sent to your email. Please check your inbox.",
          otpCode: "" // Empty since it went via email
        });
        return;
      }

      // Fallback in-memory
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = Date.now() + 10 * 60 * 1000; // 10 mins

      await DB.otps.set(email, otpCode, expires, { name, email, mobile, password });
      console.log(`[AUTH] OTP for ${email}: ${otpCode}`);

      res.json({
        success: true,
        message: "Verification code sent to your email.",
        otpCode // Returned directly for local sandbox convenience
      });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({ error: "An error occurred during signup." });
    }
  });

  // Auth: Verify OTP
  app.post("/api/auth/verify", async (req, res) => {
    try {
      const { email, code } = req.body;
      if (!email || !code) {
        res.status(400).json({ error: "Email and verification code are required." });
        return;
      }

      if (supabase) {
        // Supabase Real OTP Verification
        const { data, error } = await supabase.auth.verifyOtp({
          email,
          token: code,
          type: "signup"
        });
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }

        const otpRecord = await DB.otps.get(email);
        const userId = data.user?.id || generateId();

        const newProfile: Profile = {
          id: userId,
          name: otpRecord ? otpRecord.profileData.name : (data.user?.user_metadata?.name || "Customer"),
          email: email.toLowerCase(),
          mobile: otpRecord ? otpRecord.profileData.mobile : (data.user?.phone || ""),
          emailVerified: true,
          isBanned: false,
          createdAt: new Date().toISOString()
        };

        const existingProfile = await DB.profiles.findById(userId);
        if (!existingProfile) {
          await DB.profiles.insert(newProfile);
        }

        if (otpRecord) {
          await DB.otps.delete(email);
        }

        // Generate Local Session Token
        const token = "usr_" + generateId() + generateId();
        await DB.sessions.create(token, userId);

        res.json({
          success: true,
          token,
          profile: newProfile
        });
        return;
      }

      // Fallback in-memory
      const otpRecord = await DB.otps.get(email);
      if (!otpRecord) {
        res.status(400).json({ error: "No pending verification found for this email." });
        return;
      }

      if (Date.now() > otpRecord.expires) {
        await DB.otps.delete(email);
        res.status(400).json({ error: "Verification code has expired. Please sign up again." });
        return;
      }

      if (otpRecord.code !== code) {
        res.status(400).json({ error: "Invalid verification code." });
        return;
      }

      const userId = generateId();
      const newProfile: Profile = {
        id: userId,
        name: otpRecord.profileData.name,
        email: otpRecord.profileData.email.toLowerCase(),
        mobile: otpRecord.profileData.mobile,
        emailVerified: true,
        isBanned: false,
        createdAt: new Date().toISOString()
      };

      await DB.profiles.insert(newProfile);
      if (otpRecord?.profileData?.password) {
        await DB.passwords.set(email, otpRecord.profileData.password);
      }
      await DB.otps.delete(email);

      const token = "usr_" + generateId() + generateId();
      await DB.sessions.create(token, userId);

      res.json({
        success: true,
        token,
        profile: newProfile
      });
    } catch (err) {
      console.error("Verify OTP error:", err);
      res.status(500).json({ error: "Verification failed." });
    }
  });

  // Auth: Signin
  app.post("/api/auth/signin", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }

      if (supabase) {
        // Supabase Real Signin
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (error) {
          res.status(400).json({ error: error.message });
          return;
        }

        const userId = data.user.id;
        const profile = await DB.profiles.findById(userId);
        if (!profile) {
          res.status(400).json({ error: "Profile not found in database." });
          return;
        }

        if (profile.isBanned) {
          await supabase.auth.signOut();
          res.status(403).json({ error: "Your account has been suspended. Please contact support." });
          return;
        }

        // Generate Local Session Token
        const token = "usr_" + generateId() + generateId();
        await DB.sessions.create(token, userId);

        res.json({
          success: true,
          token,
          profile
        });
        return;
      }

      // Fallback in-memory
      const profile = await DB.profiles.findByEmail(email);
      if (!profile) {
        res.status(400).json({ error: "Invalid credentials." });
        return;
      }

      const storedPassword = await DB.passwords.get(email);
      if (!storedPassword || storedPassword !== password) {
        res.status(400).json({ error: "Invalid credentials." });
        return;
      }

      if (profile.isBanned) {
        res.status(403).json({ error: "Your account has been suspended. Please contact support." });
        return;
      }

      const token = "usr_" + generateId() + generateId();
      await DB.sessions.create(token, profile.id);

      res.json({
        success: true,
        token,
        profile
      });
    } catch (err) {
      console.error("Signin error:", err);
      res.status(500).json({ error: "Authentication failed." });
    }
  });

  // Auth: Me
  app.get("/api/auth/me", async (req, res) => {
    try {
      const userId = await getUserIdFromReq(req);
      if (!userId) {
        res.status(401).json({ error: "Not signed in." });
        return;
      }
      const profile = await DB.profiles.findById(userId);
      if (!profile) {
        res.status(401).json({ error: "Profile not found." });
        return;
      }
      if (profile.isBanned) {
        res.status(403).json({ error: "Your account has been suspended." });
        return;
      }
      res.json({ profile });
    } catch (err) {
      console.error("Auth Me error:", err);
      res.status(500).json({ error: "Session validation failed." });
    }
  });

  // Menu: Get all available menu items
  app.get("/api/menu", async (req, res) => {
    try {
      const items = await DB.foodItems.getAll(true);
      res.json({ items });
    } catch (err) {
      console.error("Get menu error:", err);
      res.status(500).json({ error: "Failed to retrieve menu catalog." });
    }
  });

  // Contact: Submit message
  app.post("/api/contacts", async (req, res) => {
    try {
      const { name, email, mobile, message } = req.body;
      if (!name || !email || !message) {
        res.status(400).json({ error: "Name, email, and message are required." });
        return;
      }

      const newMessage: ContactMessage = {
        id: "msg_" + generateId(),
        name,
        email,
        mobile,
        message,
        createdAt: new Date().toISOString()
      };

      await DB.contactMessages.insert(newMessage);

      res.json({ success: true, message: "Thank you! Your message has been sent successfully." });
    } catch (err) {
      console.error("Create contact error:", err);
      res.status(500).json({ error: "Failed to save feedback contact." });
    }
  });

  // Orders: Place order
  app.post("/api/orders", requireAuth, async (req: any, res) => {
    try {
      const { items, totalAmount, deliveryAddress, specialInstructions } = req.body;
      if (!items || !Array.isArray(items) || items.length === 0 || !deliveryAddress) {
        res.status(400).json({ error: "Cart items and delivery address are required." });
        return;
      }

      const finalAmount = totalAmount || items.reduce((sum, i) => sum + (i.price * i.qty), 0) + 30; // subtotal + 30 delivery

      const newOrder: Order = {
        id: "ord_" + Math.floor(100000 + Math.random() * 900000).toString(),
        userId: req.userId,
        userName: req.user.name,
        userEmail: req.user.email,
        userMobile: req.user.mobile,
        items,
        totalAmount: finalAmount,
        deliveryAddress,
        status: "Pending",
        createdAt: new Date().toISOString()
      };

      if (specialInstructions) {
        newOrder.adminResponse = `Special instructions: ${specialInstructions}`;
      }

      await DB.orders.insert(newOrder);

      res.json({ success: true, order: newOrder });
    } catch (err) {
      console.error("Create order error:", err);
      res.status(500).json({ error: "Failed to record purchase transaction." });
    }
  });

  // Orders: Get my orders
  app.get("/api/orders/my", requireAuth, async (req: any, res) => {
    try {
      const orders = await DB.orders.getByUserId(req.userId);
      res.json({ orders });
    } catch (err) {
      console.error("Get my orders error:", err);
      res.status(500).json({ error: "Failed to load purchase history." });
    }
  });


  // --- ADMIN API ENDPOINTS ---

  // Admin Auth: Login
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { pin, password } = req.body;
      if (pin === ADMIN_PIN && password === ADMIN_PASSWORD) {
        const token = "adm_" + generateId() + generateId();
        await DB.adminSessions.create(token);
        res.json({ success: true, token });
      } else {
        res.status(401).json({ error: "Invalid admin PIN or password." });
      }
    } catch (err) {
      console.error("Admin login error:", err);
      res.status(500).json({ error: "Admin signin system error." });
    }
  });

  // Admin Auth: Check Session
  app.get("/api/admin/check", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.json({ loggedIn: false });
        return;
      }
      const token = authHeader.split(" ")[1];
      const loggedIn = await DB.adminSessions.check(token);
      res.json({ loggedIn });
    } catch (err) {
      console.error("Admin check error:", err);
      res.json({ loggedIn: false });
    }
  });

  // Admin Auth: Logout
  app.post("/api/admin/logout", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1];
        await DB.adminSessions.delete(token);
      }
      res.json({ success: true });
    } catch (err) {
      console.error("Admin logout error:", err);
      res.status(500).json({ error: "Admin session clearance failed." });
    }
  });

  // Admin: Get Dashboard Stats
  app.get("/api/admin/stats", requireAdmin, async (req, res) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      
      const allOrders = await DB.orders.getAll();
      const allProfiles = await DB.profiles.getAll();
      const allFoodItems = await DB.foodItems.getAll();

      const todayOrders = allOrders.filter(o => o.createdAt.startsWith(today));
      const totalEarnings = allOrders
        .filter(o => o.status !== "Cancelled")
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      res.json({
        totalOrders: allOrders.length,
        todayOrders: todayOrders.length,
        pendingOrders: allOrders.filter(o => o.status === "Pending").length,
        totalUsers: allProfiles.length,
        totalMenuItems: allFoodItems.length,
        totalEarnings,
        recentOrders: allOrders.slice(0, 5)
      });
    } catch (err) {
      console.error("Admin stats error:", err);
      res.status(500).json({ error: "Failed to generate system analytics." });
    }
  });

  // Admin: Get All Orders
  app.get("/api/admin/orders", requireAdmin, async (req, res) => {
    try {
      const orders = await DB.orders.getAll();
      res.json({ orders });
    } catch (err) {
      console.error("Admin get orders error:", err);
      res.status(500).json({ error: "Failed to fetch customer orders catalog." });
    }
  });

  // Admin: Update Order Status & Admin Response
  app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, adminResponse } = req.body;

      const order = await DB.orders.updateStatusAndResponse(id, status, adminResponse);
      res.json({ success: true, order });
    } catch (err) {
      console.error("Admin patch order error:", err);
      res.status(404).json({ error: "Order not found or update failed." });
    }
  });

  // Admin: Delete Order
  app.delete("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await DB.orders.delete(id);
      res.json({ success: true });
    } catch (err) {
      console.error("Admin delete order error:", err);
      res.status(404).json({ error: "Order not found." });
    }
  });

  // Admin: Get All Menu Items (including unavailable ones)
  app.get("/api/admin/menu", requireAdmin, async (req, res) => {
    try {
      const items = await DB.foodItems.getAll(false);
      res.json({ items });
    } catch (err) {
      console.error("Admin get menu error:", err);
      res.status(500).json({ error: "Failed to retrieve full menu directory." });
    }
  });

  // Admin: Add Menu Item
  app.post("/api/admin/menu", requireAdmin, async (req, res) => {
    try {
      const { name, description, price, category, imageUrl, isAvailable } = req.body;
      if (!name || !price || !category) {
        res.status(400).json({ error: "Name, price, and category are required." });
        return;
      }

      const newItem: FoodItem = {
        id: "food_" + generateId(),
        name,
        description: description || "",
        price: parseFloat(price),
        category,
        imageUrl: imageUrl || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=600",
        isAvailable: isAvailable !== undefined ? isAvailable : true,
        createdAt: new Date().toISOString()
      };

      await DB.foodItems.insert(newItem);
      res.json({ success: true, item: newItem });
    } catch (err) {
      console.error("Admin add menu error:", err);
      res.status(500).json({ error: "Failed to register new food item." });
    }
  });

  // Admin: Edit Menu Item
  app.patch("/api/admin/menu/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { name, description, price, category, imageUrl, isAvailable } = req.body;

      const updateData: Partial<FoodItem> = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (price !== undefined) updateData.price = parseFloat(price);
      if (category !== undefined) updateData.category = category;
      if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
      if (isAvailable !== undefined) updateData.isAvailable = isAvailable;

      const updatedItem = await DB.foodItems.update(id, updateData);
      res.json({ success: true, item: updatedItem });
    } catch (err) {
      console.error("Admin patch menu error:", err);
      res.status(404).json({ error: "Food item not found." });
    }
  });

  // Admin: Delete Menu Item
  app.delete("/api/admin/menu/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await DB.foodItems.delete(id);
      res.json({ success: true });
    } catch (err) {
      console.error("Admin delete menu item error:", err);
      res.status(404).json({ error: "Food item not found." });
    }
  });

  // Admin: Get All Users
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const users = await DB.profiles.getAll();
      res.json({ users });
    } catch (err) {
      console.error("Admin get users error:", err);
      res.status(500).json({ error: "Failed to retrieve customers registry." });
    }
  });

  // Admin: Toggle User Ban Status
  app.patch("/api/admin/users/:id/ban", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isBanned } = req.body;

      await DB.profiles.updateBanStatus(id, !!isBanned);

      // Forcefully clear all active user sessions if the account is being suspended
      if (isBanned) {
        await DB.sessions.deleteByUserId(id);
      }

      const updatedUser = await DB.profiles.findById(id);
      res.json({ success: true, user: updatedUser });
    } catch (err) {
      console.error("Admin ban toggle error:", err);
      res.status(404).json({ error: "User profile not found." });
    }
  });

  // Admin: Delete User Profile & Orders
  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const user = await DB.profiles.findById(id);
      if (!user) {
        res.status(404).json({ error: "User profile not found." });
        return;
      }

      // Delete sessions
      await DB.sessions.deleteByUserId(id);
      
      // Delete profile record and any related orders
      await DB.profiles.delete(id);
      await DB.orders.deleteByUserId(id);
      await DB.passwords.delete(user.email);

      res.json({ success: true });
    } catch (err) {
      console.error("Admin delete profile error:", err);
      res.status(500).json({ error: "Failed to delete user profile." });
    }
  });

  // Admin: Get Contact Messages
  app.get("/api/admin/contacts", requireAdmin, async (req, res) => {
    try {
      const messages = await DB.contactMessages.getAll();
      res.json({ messages });
    } catch (err) {
      console.error("Admin get contacts error:", err);
      res.status(500).json({ error: "Failed to fetch visitor feedback database." });
    }
  });

  // Admin: Respond to Contact Message
  app.patch("/api/admin/contacts/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { adminResponse } = req.body;

      const updatedMsg = await DB.contactMessages.updateResponse(id, adminResponse);
      res.json({ success: true, message: updatedMsg });
    } catch (err) {
      console.error("Admin patch contact error:", err);
      res.status(404).json({ error: "Feedback comment not found." });
    }
  });

  // Admin: Delete Contact Message
  app.delete("/api/admin/contacts/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await DB.contactMessages.delete(id);
      res.json({ success: true });
    } catch (err) {
      console.error("Admin delete contact error:", err);
      res.status(404).json({ error: "Feedback comment not found." });
    }
  });


  // --- VITE AND STATIC SERVING MIDDLEWARE ---

  if (process.env.DISABLE_HMR === "true" || process.env.NODE_ENV === "production") {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Full-Stack Express Server successfully started at http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Critical server failure:", err);
});
