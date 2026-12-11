# eezzy-um

A modern full-stack web application built with Next.js, featuring user authentication, role-based access control, and a comprehensive admin dashboard. This project is deployed at:

## 🚀 Features

- **Authentication System**: Secure user authentication powered by [better-auth](https://better-auth.js.org/)
- **Role-Based Access Control**: Support for multiple user roles including admin, super_admin, and support
- **Admin Dashboard**: Comprehensive admin interface for managing users and orders
- **Responsive Design**: Built with Tailwind CSS and modern UI components using shadcn
- **Database Integration**: PostgreSQL database with Drizzle ORM for type-safe queries
- **Real-time Capabilities**: Enhanced with Vercel Analytics and blob storage
- **Email Services**: Email notifications via Resend
- **QR Code Generation**: Dynamic QR code creation with qrcode.react
- **Animations**: Smooth animations powered by Framer Motion
- **Icon Library**: Comprehensive icon set from Lucide React

## 🛠️ Tech Stack

**Frontend & Framework:**
- Next.js 16.2.6
- React 19
- TypeScript 5.7.3
- Tailwind CSS 4.3.3

**UI & Components:**
- shadcn (component library)
- Base UI React (headless components)
- Framer Motion (animations)
- Lucide React (icons)
- class-variance-authority (CSS-in-JS)

**Backend & Database:**
- Drizzle ORM 0.45.2
- PostgreSQL (pg 8.22.0)
- better-auth 1.6.23

**Services & Integrations:**
- Vercel Analytics & Blob Storage
- Resend (email service)
- QR Code generation

**Development Tools:**
- ESLint (code quality)
- PostCSS (CSS processing)

## 📋 Getting Started

### Prerequisites
- Node.js 18+ or compatible runtime
- PostgreSQL database
- Environment variables configured

### Installation

1. Clone the repository
```bash

```

2. Install dependencies
```bash
npm install
# or
yarn install
# or
pnpm install
# or
bun install
```

3. Set up environment variables
Create a `.env.local` file with your configuration

### Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The app will automatically hot-reload as you edit files.

### Building for Production

```bash
npm run build
npm start
```

### Linting

```bash
npm run lint
```

## 📁 Project Structure

```
eezzy-um/
├── app/                    # Next.js app directory
│   ├── page.tsx           # Home page with authentication check
│   ├── admin/             # Admin routes
│   └── dashboard/         # User dashboard
├── components/            # React components
│   └── landing/           # Landing page components
├── lib/                   # Utility functions
│   └── utils-auth.ts      # Authentication utilities
├── public/                # Static assets
└── package.json           # Project dependencies
```

## 🔐 Authentication & Authorization

The application uses `better-auth` for secure authentication with role-based access control:

- **Admin/Super Admin**: Full access to admin dashboard
- **Support**: Access to order management
- **User**: Access to personal dashboard

Unauthenticated users are directed to the landing page.

## 🌐 Deployment

This project is configured for easy deployment on Vercel. Check the [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.

## 📚 Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Drizzle ORM Guide](https://orm.drizzle.team)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
- [better-auth Documentation](https://better-auth.js.org/)

## 📝 License

This project is private and maintained by Xaibot0.

---

Made with ❤️ from FckIsWrngWitU
