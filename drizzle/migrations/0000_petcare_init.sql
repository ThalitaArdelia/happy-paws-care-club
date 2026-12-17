CREATE TYPE public.app_role AS ENUM ('admin', 'client');
CREATE TYPE public.booking_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');

-- Roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users read own roles, admins read all" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  display_name text,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own profile or admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- Services
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('grooming', 'dokter', 'penitipan')),
  description text NOT NULL DEFAULT '',
  price_idr integer NOT NULL CHECK (price_idr >= 0),
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active services" ON public.services
  FOR SELECT TO anon USING (is_active);
CREATE POLICY "Signed-in reads active services, admins read all" ON public.services
  FOR SELECT TO authenticated
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins insert services" ON public.services
  FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update services" ON public.services
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete services" ON public.services
  FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

-- Pets
CREATE TABLE public.pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  species text NOT NULL CHECK (species IN ('anjing', 'kucing', 'kelinci', 'burung', 'lainnya')),
  breed text,
  birth_date date,
  weight_kg numeric(5,2) CHECK (weight_kg IS NULL OR weight_kg > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pets_owner_id_idx ON public.pets (owner_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pets TO authenticated;
GRANT ALL ON public.pets TO service_role;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own pets or admin" ON public.pets
  FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Insert own pets" ON public.pets
  FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Update own pets" ON public.pets
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Delete own pets" ON public.pets
  FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

-- Bookings
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  scheduled_at timestamptz NOT NULL,
  status public.booking_status NOT NULL DEFAULT 'pending',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bookings_user_id_idx ON public.bookings (user_id, scheduled_at DESC);
CREATE INDEX bookings_pet_id_idx ON public.bookings (pet_id);
CREATE INDEX bookings_service_id_idx ON public.bookings (service_id);
CREATE INDEX bookings_scheduled_at_idx ON public.bookings (scheduled_at DESC, id);
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own bookings or admin" ON public.bookings
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Insert own bookings for own pets" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND status = 'pending'
    AND pet_id IN (SELECT id FROM public.pets WHERE owner_id = (select auth.uid()))
  );
CREATE POLICY "Update own bookings or admin" ON public.bookings
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

-- Seed: services
INSERT INTO public.services (id, name, category, description, price_idr, duration_minutes) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Mandi & Blow Dry', 'grooming', 'Mandi dengan sampo khusus, pengeringan, dan sisir bulu sampai lembut.', 75000, 60),
  ('10000000-0000-0000-0000-000000000002', 'Grooming Lengkap', 'grooming', 'Mandi, potong bulu sesuai model, potong kuku, dan bersihkan telinga.', 175000, 120),
  ('10000000-0000-0000-0000-000000000003', 'Potong Kuku & Bersih Telinga', 'grooming', 'Perawatan singkat tanpa mandi, cocok di sela jadwal grooming.', 45000, 20),
  ('10000000-0000-0000-0000-000000000004', 'Konsultasi Dokter Hewan', 'dokter', 'Pemeriksaan fisik umum dan konsultasi keluhan bersama dokter hewan.', 120000, 30),
  ('10000000-0000-0000-0000-000000000005', 'Vaksinasi Lengkap', 'dokter', 'Vaksin sesuai usia dan jenis hewan, termasuk pemeriksaan sebelum suntik.', 250000, 30),
  ('10000000-0000-0000-0000-000000000006', 'Steril Kucing', 'dokter', 'Tindakan steril oleh dokter hewan, termasuk obat dan kontrol pasca operasi.', 650000, 180),
  ('10000000-0000-0000-0000-000000000007', 'Penitipan Harian', 'penitipan', 'Titip pagi, jemput sore. Termasuk makan siang dan waktu bermain.', 90000, 480),
  ('10000000-0000-0000-0000-000000000008', 'Penitipan Menginap', 'penitipan', 'Kamar ber-AC per malam, makan dua kali, dan laporan foto harian.', 150000, 1440),
  ('10000000-0000-0000-0000-000000000009', 'Penitipan VIP', 'penitipan', 'Kamar pribadi yang lebih luas dengan kamera pantau dan jalan sore.', 275000, 1440);

-- Seed: demo clients
INSERT INTO public.profiles (user_id, display_name, email, phone) VALUES
  ('20000000-0000-0000-0000-000000000001', 'Budi Santoso', 'budi.santoso@contoh.id', '0812-5550-101'),
  ('20000000-0000-0000-0000-000000000002', 'Siti Rahmawati', 'siti.rahmawati@contoh.id', '0813-5550-102'),
  ('20000000-0000-0000-0000-000000000003', 'Andi Pratama', 'andi.pratama@contoh.id', '0852-5550-103'),
  ('20000000-0000-0000-0000-000000000004', 'Dewi Lestari', 'dewi.lestari@contoh.id', '0821-5550-104');

INSERT INTO public.pets (id, owner_id, name, species, breed, birth_date, weight_kg, notes) VALUES
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Milo', 'anjing', 'Golden Retriever', '2022-03-14', 28.50, 'Suka air, takut suara pengering.'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Kopi', 'kucing', 'Domestik', '2023-08-02', 4.20, NULL),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Luna', 'kucing', 'Persia', '2021-11-20', 3.80, 'Bulu mudah kusut, sisir pelan.'),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000003', 'Bruno', 'anjing', 'Pomeranian', '2020-06-05', 3.10, 'Alergi sampo beraroma kuat.'),
  ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', 'Mochi', 'kelinci', 'Holland Lop', '2024-01-17', 1.60, NULL),
  ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000004', 'Oyen', 'kucing', 'Domestik', '2022-09-09', 5.00, 'Agak galak saat potong kuku.');

INSERT INTO public.bookings (user_id, pet_id, service_id, scheduled_at, status, notes) VALUES
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', date_trunc('day', now()) + interval '1 day 10 hours', 'confirmed', 'Model teddy bear.'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000005', date_trunc('day', now()) + interval '3 days 14 hours', 'pending', NULL),
  ('20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', date_trunc('day', now()) + interval '2 days 9 hours', 'pending', 'Tolong pakai sampo anti kutu.'),
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', date_trunc('day', now()) + interval '1 day 16 hours', 'confirmed', 'Batuk sejak dua hari lalu.'),
  ('20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000008', date_trunc('day', now()) + interval '5 days 8 hours', 'pending', 'Menginap 2 malam.'),
  ('20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', date_trunc('day', now()) - interval '2 days' + interval '11 hours', 'completed', NULL),
  ('20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', date_trunc('day', now()) - interval '9 days' + interval '13 hours', 'completed', NULL),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000007', date_trunc('day', now()) - interval '5 days' + interval '8 hours', 'completed', NULL),
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', date_trunc('day', now()) - interval '14 days' + interval '10 hours', 'completed', NULL),
  ('20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', date_trunc('day', now()) - interval '4 days' + interval '15 hours', 'cancelled', 'Dibatalkan klien.');

-- Owner is the first admin
INSERT INTO public.user_roles (user_id, role)
VALUES ('43e8d48c-70c1-4288-b5d6-04ed028655ff', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- Booking rules (created after the seed so past demo rows are allowed)
CREATE OR REPLACE FUNCTION public.enforce_booking_rules()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  is_admin boolean := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin');
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW; -- trusted server-side work
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.scheduled_at <= now() THEN
      RAISE EXCEPTION 'Jadwal booking harus di waktu yang akan datang';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.services WHERE id = NEW.service_id AND is_active) THEN
      RAISE EXCEPTION 'Layanan tidak tersedia';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.user_id <> OLD.user_id OR NEW.pet_id <> OLD.pet_id OR NEW.service_id <> OLD.service_id
     OR NEW.scheduled_at <> OLD.scheduled_at OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Hanya status booking yang bisa diubah';
  END IF;

  IF NOT is_admin THEN
    IF NEW.status <> 'cancelled' OR OLD.status NOT IN ('pending', 'confirmed')
       OR NEW.notes IS DISTINCT FROM OLD.notes THEN
      RAISE EXCEPTION 'Klien hanya bisa membatalkan booking yang belum selesai';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_booking_rules() FROM public, anon, authenticated;

CREATE TRIGGER bookings_enforce_rules
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_rules();

-- Dashboard totals; runs with the caller's access, so clients only count their own rows
CREATE OR REPLACE FUNCTION public.booking_stats()
RETURNS json
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT json_build_object(
    'pending', (SELECT count(*) FROM bookings WHERE status = 'pending'),
    'confirmed', (SELECT count(*) FROM bookings WHERE status = 'confirmed'),
    'completed', (SELECT count(*) FROM bookings WHERE status = 'completed'),
    'cancelled', (SELECT count(*) FROM bookings WHERE status = 'cancelled'),
    'revenue_idr', (SELECT coalesce(sum(s.price_idr), 0) FROM bookings b JOIN services s ON s.id = b.service_id WHERE b.status = 'completed'),
    'clients', (SELECT count(*) FROM profiles),
    'pets', (SELECT count(*) FROM pets)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.booking_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.booking_stats() TO authenticated, service_role;