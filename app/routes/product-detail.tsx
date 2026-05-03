"use client";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { authService, AuthError } from "../services/authService";
import { analytics } from "../utils/analytics";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function readFileAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") {
				resolve(reader.result);
				return;
			}

			reject(new Error("Failed to read image file"));
		};
		reader.onerror = () => reject(new Error("Failed to read image file"));
		reader.readAsDataURL(file);
	});
}

type Item = {
	_id: string;
	name: string;
	description: string;
	price: number;
	category: string;
	stock: number;
	imageUrl: string;
	rating: number;
};

function toNumber(value: string | null | undefined, fallback: number) {
	if (typeof value !== "string") return fallback;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

export default function ProductDetailPage() {
	const navigate = useNavigate();
	const { id: itemId } = useParams();
	const formRef = useRef<HTMLFormElement>(null);
	const [item, setItem] = useState<Item | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [backendError, setBackendError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isLoading, setIsLoading] = useState(true);

	// Load item on mount
	useEffect(() => {
		if (!authService.isAuthenticated()) {
			navigate("/login");
			return;
		}

		let isMounted = true;

		const loadItem = async (productId: string) => {
			try {
				const response = await authService.fetchWithToken(`${API_BASE_URL}/items/${productId}`);

				if (!response.ok) {
					if (isMounted) {
						setItem(null);
						setBackendError(
							response.status === 404
								? "Product not found"
								: "Unable to load products at this time. Please refresh the page.",
						);
						setIsLoading(false);
					}
					return;
				}

				const data = (await response.json()) as Item;
				if (isMounted) {
					setItem(data);
					setBackendError(null);
					setIsLoading(false);
					analytics.trackViewProductDetail(data._id, data.name);
				}
			} catch (err) {
				if (err instanceof AuthError && err.statusCode === 401) {
					navigate("/login");
					return;
				}

				if (isMounted) {
					setItem(null);
					setBackendError("Unable to load products at this time. Please refresh the page.");
					setIsLoading(false);
				}
			}
		};

		if (itemId) {
			void loadItem(itemId);
		} else {
			setBackendError("Missing product ID");
			setIsLoading(false);
		}

		return () => {
			isMounted = false;
		};
	}, [itemId, navigate]);

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);

		if (!itemId) {
			setError("Missing product ID");
			setIsSubmitting(false);
			return;
		}

		const formData = new FormData(formRef.current!);
		const name = formData.get("name")?.toString().trim() || "";
		const priceStr = formData.get("price")?.toString() || "";
		const price = Number(priceStr);
		const category = formData.get("category")?.toString().trim() || "General";
		const stock = Math.max(0, Number(formData.get("stock") || 0));
		const description = formData.get("description")?.toString().trim() || "";
		const imageFile = formData.get("image");
		let imageUrl = formData.get("currentImageUrl")?.toString() || "";

		if (!name) {
			setError("Name is required");
			setIsSubmitting(false);
			return;
		}
		if (!Number.isFinite(price) || price < 0) {
			setError("Price must be a valid number >= 0");
			setIsSubmitting(false);
			return;
		}

		if (imageFile instanceof File && imageFile.size > 0) {
			if (!imageFile.type.startsWith("image/")) {
				setError("Please upload a valid image file");
				setIsSubmitting(false);
				return;
			}
			const maxImageSize = 2 * 1024 * 1024;
			if (imageFile.size > maxImageSize) {
				setError("Image must be 2MB or smaller");
				setIsSubmitting(false);
				return;
			}
			imageUrl = await readFileAsDataUrl(imageFile);
		}

		const updatePayload = {
			name,
			description,
			price,
			category,
			stock,
			imageUrl,
		};

		try {
			const response = await authService.fetchWithToken(`${API_BASE_URL}/items/${itemId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(updatePayload),
			});
			if (!response.ok) {
				const errorText = await response.text();
				setError(errorText || "Failed to update product");
				setIsSubmitting(false);
				return;
			}
			analytics.trackUpdateProduct(itemId, name, price);
			navigate("/products");
		} catch (err) {
			if (err instanceof AuthError && err.statusCode === 401) {
				navigate("/login");
				return;
			}
			const errorMsg = err instanceof Error ? err.message : "Unable to save product at this time";
			analytics.trackError("Update Product Error", errorMsg);
			setError(errorMsg);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleDelete = async () => {
		if (!itemId) {
			setError("Missing product ID");
			return;
		}

		if (!confirm("Are you sure you want to delete this product?")) {
			return;
		}

		setIsSubmitting(true);
		setError(null);

		try {
			const response = await authService.fetchWithToken(`${API_BASE_URL}/items/${itemId}`, {
				method: "DELETE",
			});
			if (!response.ok) {
				const errorText = await response.text();
				setError(errorText || "Failed to delete product");
				setIsSubmitting(false);
				return;
			}
			analytics.trackDeleteProduct(itemId, item?.name || "Unknown Product");
			navigate("/products");
		} catch (err) {
			if (err instanceof AuthError && err.statusCode === 401) {
				navigate("/login");
				return;
			}
			const errorMsg = err instanceof Error ? err.message : "Unable to delete product at this time";
			analytics.trackError("Delete Product Error", errorMsg);
			setError(errorMsg);
			setIsSubmitting(false);
		}
	};

	return (
		<AppShell title="Product Detail">
			<section className="rounded-(--radius) border border-(--line) bg-(--surface) p-5 shadow-(--shadow-soft) sm:p-6">
				{isLoading ? (
					<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_1.1fr]" aria-busy="true" aria-live="polite">
						<div className="overflow-hidden rounded-(--radius) border border-(--line) bg-[#f8fbfb] shadow-(--shadow-soft)">
							<div className="h-64 animate-pulse bg-[#e7efee] sm:h-80" />
							<div className="flex flex-col gap-3 p-4">
								<div className="h-5 w-24 rounded-full bg-[#e7efee]" />
								<div className="h-7 w-3/4 rounded bg-[#e7efee]" />
								<div className="h-4 w-full rounded bg-[#e7efee]" />
								<div className="h-4 w-5/6 rounded bg-[#e7efee]" />
							</div>
						</div>

						<div className="rounded-(--radius) border border-(--line) bg-(--surface) p-5 shadow-(--shadow-soft)">
							<div className="mb-5 h-8 w-52 animate-pulse rounded bg-[#e7efee]" />
							<div className="grid gap-4 sm:grid-cols-2">
								{Array.from({ length: 6 }).map((_, index) => (
									<div key={index} className={index === 4 || index === 5 ? "sm:col-span-2" : ""}>
										<div className="mb-2 h-4 w-20 animate-pulse rounded bg-[#e7efee]" />
										<div className="h-12 animate-pulse rounded-[10px] border border-(--line) bg-[#f8fbfb]" />
									</div>
								))}
							</div>
							<div className="mt-6 flex flex-col gap-3 sm:flex-row">
								<div className="h-11 flex-1 animate-pulse rounded-[10px] bg-[#edf7f6]" />
								<div className="h-11 flex-1 animate-pulse rounded-[10px] bg-[#e7efee]" />
								<div className="h-11 flex-1 animate-pulse rounded-[10px] bg-[#fde8e8]" />
							</div>
						</div>
					</div>
				) : backendError ? (
					<p className="mb-4 rounded-lg bg-[#edf7f6] px-3 py-2 text-(--primary-strong)">
						{backendError}
					</p>
				) : null}

				{item ? (
					<>
						<h2 className="m-0 text-[1.5rem] font-semibold font-['Poppins',sans-serif]">Manage Product</h2>
						<p className="mt-2 text-(--muted)">Edit product information including name, price, description, category, and stock levels.</p>

						{error ? (
							<p className="mt-4 rounded-lg bg-[#fde8e8] px-3 py-2 text-(--danger)">
								{error}
							</p>
						) : null}

						<form ref={formRef} onSubmit={handleSubmit} encType="multipart/form-data" className="mt-5 grid gap-4 sm:grid-cols-2">
							<label className="flex flex-col gap-2 font-semibold text-(--text)">
								Name
								<input
									name="name"
									required
									defaultValue={item.name}
									className="rounded-[10px] border border-[#cfd5db] bg-white px-3 py-3 outline-none transition focus:border-(--primary) focus:ring-4 focus:ring-[#e1f2f0]"
									disabled={isSubmitting}
								/>
							</label>

							<label className="flex flex-col gap-2 font-semibold text-(--text)">
								Price
								<input
									name="price"
									type="number"
									min="0"
									step="0.01"
									required
									defaultValue={item.price}
									className="rounded-[10px] border border-[#cfd5db] bg-white px-3 py-3 outline-none transition focus:border-(--primary) focus:ring-4 focus:ring-[#e1f2f0]"
									disabled={isSubmitting}
								/>
							</label>

							<label className="flex flex-col gap-2 font-semibold text-(--text)">
								Category
								<input
									name="category"
									defaultValue={item.category}
									className="rounded-[10px] border border-[#cfd5db] bg-white px-3 py-3 outline-none transition focus:border-(--primary) focus:ring-4 focus:ring-[#e1f2f0]"
									disabled={isSubmitting}
								/>
							</label>

							<label className="flex flex-col gap-2 font-semibold text-(--text)">
								Stock
								<input
									name="stock"
									type="number"
									min="0"
									defaultValue={item.stock}
									className="rounded-[10px] border border-[#cfd5db] bg-white px-3 py-3 outline-none transition focus:border-(--primary) focus:ring-4 focus:ring-[#e1f2f0]"
									disabled={isSubmitting}
								/>
							</label>

							<label className="flex flex-col gap-2 font-semibold text-(--text) sm:col-span-2">
								Replace Image
								<input
									name="image"
									type="file"
									accept="image/*"
									className="rounded-[10px] border border-dashed border-[#cfd5db] bg-[#f8fbfb] px-3 py-2.5 outline-none file:mr-4 file:rounded-lg file:border-0 file:bg-[#edf7f6] file:px-3 file:py-2 file:font-semibold file:text-(--primary-strong)"
									disabled={isSubmitting}
								/>
							</label>

							<input type="hidden" name="currentImageUrl" value={item.imageUrl || ""} />

							<label className="flex flex-col gap-2 font-semibold text-(--text) sm:col-span-2">
								Description
								<textarea
									name="description"
									rows={5}
									defaultValue={item.description}
									className="rounded-[10px] border border-[#cfd5db] bg-white px-3 py-3 outline-none transition focus:border-(--primary) focus:ring-4 focus:ring-[#e1f2f0]"
									disabled={isSubmitting}
								/>
							</label>

							<div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row">
								<Link
									to="/products"
									className="inline-flex items-center justify-center rounded-[10px] bg-[#edf7f6] px-4 py-3 text-sm font-semibold text-(--primary-strong) transition hover:bg-[#dff1ef]"
									aria-label="Cancel editing and go back to product list"
								>
									Cancel
								</Link>

								<button
									type="submit"
									className="inline-flex items-center justify-center rounded-[10px] bg-(--primary) px-4 py-3 text-sm font-semibold text-white shadow-(--shadow-soft) transition hover:-translate-y-0.5 hover:bg-(--primary-strong) disabled:cursor-not-allowed disabled:opacity-75"
									disabled={isSubmitting}
								>
									{isSubmitting ? "Saving..." : "Save Changes"}
								</button>

								<button
									type="button"
									onClick={handleDelete}
									className="inline-flex items-center justify-center rounded-[10px] bg-[#fde8e8] px-4 py-3 text-sm font-semibold text-(--danger) transition hover:bg-[#fcdcdc] disabled:cursor-not-allowed disabled:opacity-75"
									disabled={isSubmitting}
								>
									Delete Product
								</button>
							</div>
						</form>
					</>
				) : (
					<div className="mt-4 flex flex-col gap-4">
						<p className="text-(--muted)">
							{backendError || "This product cannot be loaded right now."}
						</p>
						<div>
							<Link
								to="/products"
								className="inline-flex items-center justify-center rounded-[10px] bg-[#edf7f6] px-4 py-3 text-sm font-semibold text-(--primary-strong) transition hover:bg-[#dff1ef]"
							>
								Back to Product List
							</Link>
						</div>
					</div>
				)}
			</section>
		</AppShell>
	);
}
