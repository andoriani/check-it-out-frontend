import { Link } from "react-router";
import { formatRupiah } from "../../utils/currency";

export type ProductCardItem = {
	_id: string;
	name: string;
	description: string;
	price: number;
	category: string;
	stock: number;
	imageUrl: string;
	rating: number;
};

type ProductCardVariant = "compact" | "detailed";

type ProductCardProps = {
	item: ProductCardItem;
	variant?: ProductCardVariant;
	actionLabel: string;
	to: string;
};

export function ProductCard({ item, variant = "detailed", actionLabel, to }: ProductCardProps) {
	const isCompact = variant === "compact";
	const imageShellClassName = isCompact
		? "aspect-4/3 bg-[#edf7f6]"
		: "grid h-52.5 place-items-center overflow-hidden bg-[#edf7f6]";

	return (
		<article
			className={[
				"group overflow-hidden border border-[#e8ecef] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.1)]",
				isCompact ? "rounded-2xl" : "flex h-full flex-col rounded-(--radius) border-(--line) bg-(--surface) shadow-(--shadow-soft)",
			].join(" ")}
		>
			<div className={imageShellClassName}>
				{item.imageUrl ? (
					<img
						src={item.imageUrl}
						alt={item.name}
						className={[
							"h-full w-full object-cover",
							isCompact ? "transition duration-300 group-hover:scale-[1.03]" : "object-center",
						].join(" ")}
						loading={isCompact ? undefined : "lazy"}
						decoding={isCompact ? undefined : "async"}
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase tracking-[0.2em] text-(--primary-strong)">
						No Image
					</div>
				)}
			</div>

			<div className={isCompact ? "flex h-full flex-col gap-3 p-4" : "flex h-full flex-col gap-3 p-4"}>
				<div>
					<p className="inline-flex w-fit items-center rounded-full bg-[#edf7f6] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-(--primary-strong)">
						{item.category || "General"}
					</p>
					<h3 className={isCompact ? "mt-2 line-clamp-2 text-[1.05rem] font-semibold leading-snug" : "m-0 overflow-hidden text-[1.15rem] font-semibold leading-[1.3] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]"}>
						{item.name}
					</h3>
					<p className={isCompact ? "mt-2 line-clamp-3 text-sm text-(--muted)" : "m-0 overflow-hidden leading-[1.4] text-(--muted) [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]"}>
						{item.description || "No description"}
					</p>
				</div>

				<div className={isCompact ? "mt-auto flex items-center justify-between gap-3" : "mt-auto flex items-center justify-between gap-3 text-(--muted)"}>
				<strong className="text-[1.05rem] text-(--text)">{formatRupiah(item.price)}</strong>
					{isCompact ? null : <span>Stock: {item.stock}</span>}
				</div>

				<Link
					to={to}
					className={isCompact ? "inline-flex items-center justify-center rounded-[10px] bg-[#edf7f6] px-4 py-2.5 text-sm font-semibold text-(--primary-strong) transition hover:bg-[#dff1ef]" : "inline-flex w-full items-center justify-center rounded-[10px] bg-(--primary) px-4 py-3 text-sm font-semibold text-white shadow-(--shadow-soft) transition hover:-translate-y-0.5 hover:bg-(--primary-strong)"}
				>
					{actionLabel}
				</Link>
			</div>
		</article>
	);
}