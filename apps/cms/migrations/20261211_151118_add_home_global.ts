import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`home_skills\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`value\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`home\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`home_skills_order_idx\` ON \`home_skills\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`home_skills_parent_id_idx\` ON \`home_skills\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`home\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`kicker\` text DEFAULT '// おそろしき、なんでも屋 — engineer / DJ / VJ',
  	\`name\` text DEFAULT 'napochaan',
  	\`lead\` text DEFAULT 'さまざまな「破壊」、承っております。',
  	\`sub\` text DEFAULT 'も～っと！ドパガキ！！！！！！！！！！！！！！(11期)',
  	\`now\` text DEFAULT 'DJ / VJ / グラフィック制作',
  	\`likes\` text DEFAULT '音楽 · glitch · VRChat · コラージュ · 崩壊(pixelsort・datamosh)',
  	\`wants\` text DEFAULT '見たことのない楽しいことを、持てる技術ぜんぶで。',
  	\`statement\` text DEFAULT 'そのまま伝わるより、少し解釈が変わって届いてほしくて。コードも映像も音も、そのための道具。あなたの一部をください、ぼくのすべてをあげるので。',
  	\`_status\` text DEFAULT 'draft',
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE INDEX \`home__status_idx\` ON \`home\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`_home_v_version_skills\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`value\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_home_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_home_v_version_skills_order_idx\` ON \`_home_v_version_skills\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_home_v_version_skills_parent_id_idx\` ON \`_home_v_version_skills\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_home_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`version_kicker\` text DEFAULT '// おそろしき、なんでも屋 — engineer / DJ / VJ',
  	\`version_name\` text DEFAULT 'napochaan',
  	\`version_lead\` text DEFAULT 'さまざまな「破壊」、承っております。',
  	\`version_sub\` text DEFAULT 'も～っと！ドパガキ！！！！！！！！！！！！！！(11期)',
  	\`version_now\` text DEFAULT 'DJ / VJ / グラフィック制作',
  	\`version_likes\` text DEFAULT '音楽 · glitch · VRChat · コラージュ · 崩壊(pixelsort・datamosh)',
  	\`version_wants\` text DEFAULT '見たことのない楽しいことを、持てる技術ぜんぶで。',
  	\`version_statement\` text DEFAULT 'そのまま伝わるより、少し解釈が変わって届いてほしくて。コードも映像も音も、そのための道具。あなたの一部をください、ぼくのすべてをあげるので。',
  	\`version__status\` text DEFAULT 'draft',
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer
  );
  `)
  await db.run(sql`CREATE INDEX \`_home_v_version_version__status_idx\` ON \`_home_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_home_v_created_at_idx\` ON \`_home_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_home_v_updated_at_idx\` ON \`_home_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_home_v_latest_idx\` ON \`_home_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_home_v_autosave_idx\` ON \`_home_v\` (\`autosave\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`home_skills\`;`)
  await db.run(sql`DROP TABLE \`home\`;`)
  await db.run(sql`DROP TABLE \`_home_v_version_skills\`;`)
  await db.run(sql`DROP TABLE \`_home_v\`;`)
}
