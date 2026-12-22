// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { Pagination } from "@cloudflare/kumo";
import { useTranslation } from "react-i18next";
import type { Dispatch, SetStateAction } from "react";

export default function MailPagination(props: {
	page: number;
	setPage: Dispatch<SetStateAction<number>>;
	perPage: number;
	totalCount: number;
}) {
	const { i18n } = useTranslation();
	if (props.totalCount <= props.perPage) return null;
	const zh = i18n.language.startsWith("zh");
	return (
		<div className="mail-pager">
			<Pagination
				{...props}
				labels={
					zh
						? {
								navigation: "分页",
								firstPage: "首页",
								previousPage: "上一页",
								nextPage: "下一页",
								lastPage: "末页",
								pageNumber: "页码",
							}
						: undefined
				}
			>
				<Pagination.Info>
					{({ pageShowingRange, totalCount }) =>
						zh
							? `第 ${pageShowingRange} 条，共 ${totalCount} 条`
							: `Showing ${pageShowingRange} of ${totalCount}`
					}
				</Pagination.Info>
				<Pagination.Controls />
			</Pagination>
		</div>
	);
}
