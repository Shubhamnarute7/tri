import type { NextRequest } from "next/server"

// Simple in-memory user storage (replace with database in production)
const users = new Map()

export async function POST(request: NextRequest) {
  try {
    const { email, password, firstName, lastName, company } = await request.json()

    if (!email || !password || !firstName) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (users.has(email)) {
      return new Response(JSON.stringify({ error: "User already exists" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    // Simple password validation
    if (password.length < 6) {
      return new Response(JSON.stringify({ error: "Password must be at least 6 characters" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const user = {
      id: Date.now().toString(),
      email,
      firstName,
      lastName,
      company,
      createdAt: new Date().toISOString(),
      validationsUsed: 0,
      plan: "free",
    }

    users.set(email, { ...user, password })

    // Return user without password
    return new Response(
      JSON.stringify({
        success: true,
        user: { ...user },
      }),
      {
        status: 201,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}
