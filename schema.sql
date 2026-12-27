-- KM Pulse. Yangi, alohida TiDB bazasida bir marta bajaring.
-- Qayta ishga tushirish xavfsiz: seed mavjud ovozlarni o‘chirmaydi.
CREATE TABLE IF NOT EXISTS polls (
 id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 title VARCHAR(120) NOT NULL,
 is_public TINYINT NOT NULL DEFAULT 0,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_public_date (is_public,created_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS questions (
 id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 poll_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 sort_order INT UNSIGNED NOT NULL,
 label VARCHAR(240) NOT NULL,
 UNIQUE KEY uq_question_order (poll_id,sort_order)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS poll_options (
 id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 question_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 sort_order INT UNSIGNED NOT NULL,
 label VARCHAR(100) NOT NULL,
 UNIQUE KEY uq_option_order (question_id,sort_order)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS votes (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 question_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 option_id VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 voter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_one_vote (question_id,voter_id),
 KEY idx_vote_count (question_id,option_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS creation_limits (
 scope VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 day_bucket DATE NOT NULL,
 request_count INT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (scope,day_bucket)
);
-- Bitta voter_id har bir savolga bir marta ovoz beradi.
-- Yuqoridagi UNIQUE KEY parallel yuborilgan so‘rovlarni ham cheklaydi.
INSERT IGNORE INTO polls(id,title,is_public) VALUES ('km-pulse','IT va kelajak texnologiyalari',1);
INSERT IGNORE INTO questions(id,poll_id,sort_order,label) VALUES
('q01','km-pulse',1,'Qaysi texnologiyani o‘rganishni xohlaysiz?'),
('q02','km-pulse',2,'Dasturlashni o‘rganishning qaysi usuli sizga qulay?'),
('q03','km-pulse',3,'Qaysi turdagi dastur yaratishni xohlaysiz?'),
('q04','km-pulse',4,'Texnologiyada siz uchun eng muhim jihat nima?'),
('q05','km-pulse',5,'Kelajakda qaysi sohaga qiziqishingiz ko‘proq?'),
('q06','km-pulse',6,'Ta’limda texnologiya qanday yordam berishi kerak?'),
('q07','km-pulse',7,'Qaysi qurilma orqali o‘rganish qulay?'),
('q08','km-pulse',8,'Yangi loyihada qaysi ko‘nikmani rivojlantirmoqchisiz?'),
('q09','km-pulse',9,'Interaktiv saytning qaysi xususiyati sizga yoqadi?'),
('q10','km-pulse',10,'Keyingi KM Pulse so‘rovnomasi qaysi mavzuda bo‘lsin?');
INSERT IGNORE INTO poll_options(id,question_id,sort_order,label) VALUES
('o01-1','q01',1,'Sun’iy intellekt'),
('o01-2','q01',2,'Robototexnika'),
('o01-3','q01',3,'Dasturlash'),
('o01-4','q01',4,'Kiberxavfsizlik'),
('o02-1','q02',1,'Video darslar'),
('o02-2','q02',2,'Amaliy loyihalar'),
('o02-3','q02',3,'Kitob va maqolalar'),
('o02-4','q02',4,'Ustoz bilan mashg‘ulot'),
('o03-1','q03',1,'Veb-sayt'),
('o03-2','q03',2,'Mobil ilova'),
('o03-3','q03',3,'O‘yin'),
('o03-4','q03',4,'Ta’lim platformasi'),
('o04-1','q04',1,'Qulaylik'),
('o04-2','q04',2,'Tezlik'),
('o04-3','q04',3,'Xavfsizlik'),
('o04-4','q04',4,'Chiroyli dizayn'),
('o05-1','q05',1,'Sun’iy intellekt'),
('o05-2','q05',2,'Robototexnika'),
('o05-3','q05',3,'Ma’lumotlar tahlili'),
('o05-4','q05',4,'Dizayn'),
('o06-1','q06',1,'Tushuntirish'),
('o06-2','q06',2,'Mashq qilish'),
('o06-3','q06',3,'Ijodkorlik'),
('o06-4','q06',4,'Vaqtni rejalash'),
('o07-1','q07',1,'Telefon'),
('o07-2','q07',2,'Noutbuk'),
('o07-3','q07',3,'Planshet'),
('o07-4','q07',4,'Kompyuter'),
('o08-1','q08',1,'Dasturlash'),
('o08-2','q08',2,'Grafik dizayn'),
('o08-3','q08',3,'Jamoada ishlash'),
('o08-4','q08',4,'Muammo yechish'),
('o09-1','q09',1,'Jonli animatsiya'),
('o09-2','q09',2,'Oddiy navigatsiya'),
('o09-3','q09',3,'Moslashuvchan dizayn'),
('o09-4','q09',4,'Tezkor javob'),
('o10-1','q10',1,'Kelajak kasblari'),
('o10-2','q10',2,'Texnologiyalar'),
('o10-3','q10',3,'Ta’lim'),
('o10-4','q10',4,'Ijod va dizayn');
