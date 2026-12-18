# Tawseel (توصيل)

Databases I project, German University in Cairo, Winter 2026, Team 87.

A local delivery marketplace for Cairo, built in ASP.NET Core (.NET 7 or newer) on the Milestone 2 database.
Every action calls the matching Milestone 2 procedure, function or view; the website holds no business logic of its own.

## What is in this repository

| File | What it is |
|---|---|
| `Tawseel.sln`, `Tawseel/` | The website (C#, HTML, CSS, JavaScript) |
| `tawseel_base.sql` | The database the website runs on. Provided by the Databases I course for Milestone 3; only the database name was changed |
| `seed_data.sql` | Mock sample data: invented people, businesses, products and orders |
| `Team_87.sql` | Our read-only helper views and functions for the website |
| `tawseel.sql` | Our own Milestone 2 database: tables, views, functions and procedures |

`tawseel.sql` and `tawseel_base.sql` create a database with the same name, and `tawseel.sql` deletes an
existing one first. Run only `tawseel_base.sql` for the website.

## Run it

1. **Database.** In Visual Studio or SSMS, connected to `(localdb)\MSSQLLocalDB`, run in this order:
   1. `tawseel_base.sql` (creates `LocalDeliveryMarketplace_Team_87`)
   2. `seed_data.sql` (mock sample data)
   3. **`Team_87.sql`** (our read-only helper views and functions)
2. **Website.** Open `Tawseel.sln` in Visual Studio and press **F5**.
   The first build downloads one package (`Microsoft.Data.SqlClient`), so you need internet once.
   The browser opens at **http://localhost:5087**.
3. **Check the connection** at http://localhost:5087/api/health. It should name the database.

If your SQL Server is not LocalDB, change `ConnectionStrings:Tawseel` in `Tawseel/appsettings.json`.

### Sample accounts (from the seed data)

| Role | Username | Password |
|---|---|---|
| Super Admin | mona.hassan | Pass@001 |
| Zone Admin (Maadi) | karim.adel | Pass@002 |
| Customer | ahmed.salem | Pass@017 |
| Partner | tarek.fouad | Pass@004 |
| Rider | ali.ibrahim | Pass@012 |

The sign-in form has a "Fill in a sample …" link for each role.

### If something goes wrong

- **"Project type not supported" or no .NET SDK:** open *Visual Studio Installer → Modify* and tick **ASP.NET and web development**.
- **"Tawseel can't reach its database":** make sure the three scripts ran without errors on `(localdb)\MSSQLLocalDB`.

## How it is built

```
Tawseel/
  Program.cs                 sign-in cookie, error handling, static files
  Data/Db.cs                 the only code that talks to SQL Server (parameters only)
  Data/Reply.cs              turns return codes 0 … -9 into "what went wrong + how to fix it"
  Endpoints/*.cs             one file per component; each action names the M2 object it uses
  wwwroot/                   the interface (HTML, CSS, JavaScript; no frameworks)
Team_87.sql                  helper views/functions, read-only
tawseel_base.sql             database from the course
seed_data.sql                mock sample data
tawseel.sql                  our own Milestone 2 database
```

- The signed-in user's id lives in a secure cookie; nobody types their own id, and every
  "my …" request is checked against the signed-in user.
- Return codes are mapped per action to plain messages (Table 3.1). Raw SQL errors never reach the page.
- Forms are checked before anything is sent: required fields, numbers, dates, 11-digit phones, 16-digit cards.
- Actions that can't be undone (blacklist, suspend, cancel order, delete address, reject) ask first and list what will happen.

### Design

Cairo's blue enamel street signs are the visual idea: zones, addresses and the logo are bilingual enamel plates.
Checkout prints a thermal receipt that builds the total line by line. Riders confirm pick-up and delivery by
holding a button. Orders show each part's journey and an arrival estimate explained from the business's
promised time and the zone's real ride times. Light and dark mode; Ctrl+K jumps anywhere.

### Helpers added in Team_87.sql

| Helper | Why |
|---|---|
| `h_PartnerProfile` | The partner's name for the partner home page |
| `h_MyFavoriteBusinesses` | `My_Favorites` only returns products |
| `h_ProductCategories` | Category list for "browse by category" |
| `h_BusinessCards` | Type, zone, open now and rating for business cards |
| `h_ProductCatalog` | Product names for messages ("2 × Koshary Large added") |
| `h_OrderDays` | Days that have orders, for the daily revenue report |

## Team

Farah Tarek, Bassem Ahmed Farhat, Rawan Waleed, Abdalla Hamdi and Habiba Albarody.
The comments in `tawseel.sql` show who wrote each database object.
