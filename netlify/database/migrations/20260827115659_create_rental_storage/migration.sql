CREATE TABLE "rental_storage" (
	"namespace" text,
	"key" text,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rental_storage_pkey" PRIMARY KEY("namespace","key")
);
