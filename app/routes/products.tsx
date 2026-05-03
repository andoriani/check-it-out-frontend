import type { Route } from "./+types/products";
import { useEffect, useState } from "react";
import { Link, useLoaderData, redirect, useNavigate } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { ProductCard, type ProductCardItem } from "../components/product/ProductCard";
import { authService, AuthError } from "../services/authService";
import { analytics } from "../utils/analytics";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

type LoaderData = {
	items: ProductCardItem[];
	backendError?: string;
};

export async function loader() {
	const isBrowser = typeof window !== "undefined";
	
	// On server, can't access localStorage, so skip API call
	if (!isBrowser) {
		return { items: [] } satisfies LoaderData;
	}

	try {
		const response = await authService.fetchWithToken(`${API_BASE_URL}/items`);

		if (!response.ok) {
			return {
				items: [],
				backendError: "Unable to load products at this time. Please refresh the page.",
			} satisfies LoaderData;
		}

		const items = (await response.json()) as ProductCardItem[];
		return { items } satisfies LoaderData;
	} catch (error) {
		// If auth error (401), redirect to login
		if (error instanceof AuthError && error.statusCode === 401) {
			return redirect("/login");
		}

		return {
			items: [],
			backendError: "Unable to load products at this time. Please refresh the page.",
		} satisfies LoaderData;
	}
}

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Shop All | Check-it-Out!" },
		{ name: "description", content: "Browse all products on Check-it-Out! - Your trusted source for quality items." },
	];
}

export default function ProductsPage() {
	const navigate = useNavigate();
	const loaderData = useLoaderData<typeof loader>() as LoaderData;
	const [items, setItems] = useState<ProductCardItem[]>(loaderData.items);
	const [backendError, setBackendError] = useState<string | undefined>(loaderData.backendError);
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		if (!authService.isAuthenticated()) {
			navigate("/login");
			return;
		}

		let isMounted = true;

		const loadItems = async () => {
			try {
				const response = await authService.fetchWithToken(`${API_BASE_URL}/items`);

				if (!response.ok) {
					if (isMounted) {
						setItems([]);
						setBackendError("Unable to load products at this time. Please refresh the page.");
						setIsLoading(false);
					}
					return;
				}

				const data = (await response.json()) as ProductCardItem[];
				if (isMounted) {
					setItems(data);
					setBackendError(undefined);
					setIsLoading(false);
					analytics.trackViewProducts(data.length);
				}
			} catch (error) {
				if (error instanceof AuthError && error.statusCode === 401) {
					navigate("/login");
					return;
				}

				if (isMounted) {
					setItems([]);
					setBackendError("Unable to load products at this time. Please refresh the page.");
						setIsLoading(false);
				}
			}
		};

		void loadItems();

		return () => {
			isMounted = false;
		};
	}, [navigate]);

	return (
		<AppShell title="All Products">
			{backendError ? (
				<section className="rounded-(--radius) border border-[#d5e9e7] bg-[#edf7f6] px-5 py-4 text-(--primary-strong) shadow-(--shadow-soft)">
					{backendError}
				</section>
			) : null}

			{isLoading ? (
				<section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-live="polite">
					{Array.from({ length: 6 }).map((_, index) => (
						<div
							key={index}
							className="h-96 animate-pulse rounded-(--radius) border border-(--line) bg-(--surface) shadow-(--shadow-soft)"
						>
							<div className="h-52 bg-[#e7efee]" />
							<div className="flex flex-col gap-3 p-4">
								<div className="h-6 w-28 rounded-full bg-[#edf7f6]" />
								<div className="h-5 w-4/5 rounded bg-[#e7efee]" />
								<div className="h-4 w-full rounded bg-[#e7efee]" />
								<div className="h-4 w-3/4 rounded bg-[#e7efee]" />
								<div className="mt-auto h-11 rounded-[10px] bg-[#e7efee]" />
							</div>
						</div>
					))}
				</section>
			) : items.length === 0 ? (
				<section className="flex min-h-62.5 flex-col items-center justify-center rounded-(--radius) border border-(--line) bg-(--surface) px-5 py-10 text-center shadow-(--shadow-soft)">
					<h2 className="m-0 text-[1.5rem] font-semibold font-['Poppins',sans-serif]">
						No Items Available
					</h2>
					<p className="mt-2 max-w-xl text-(--muted)">
						{backendError
							? "We're temporarily unavailable. Please check back soon!"
							: "Our collection is being updated. Check back soon for new arrivals!"}
					</p>
					<div className="mt-4">
						<Link
							to="/products/new"
						className="inline-flex items-center justify-center rounded-[10px] bg-(--primary) px-4 py-3 text-sm font-semibold text-white shadow-(--shadow-soft) transition hover:-translate-y-0.5 hover:bg-(--primary-strong)"
						>
							Add New Item
						</Link>
					</div>
				</section>
			) : (
				<section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{items.map((item) => (
						<ProductCard key={item._id} item={item} actionLabel="View Item" to={`/products/${item._id}`} />
					))}
				</section>
			)}
		</AppShell>
	);
}
