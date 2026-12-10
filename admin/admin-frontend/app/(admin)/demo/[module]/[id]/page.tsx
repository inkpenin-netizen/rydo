"use client";
import { use } from "react";
import { Guard } from "../../../../../components/shell";
import { DetailPage } from "../../../../../features/demo/detail";
export default function Page({
  params,
}: {
  params: Promise<{ module: string; id: string }>;
}) {
  const { module, id } = use(params);
  return (
    <Guard permission="demo.view">
      <DetailPage key={`${module}/${id}`} moduleKey={module} id={id} />
    </Guard>
  );
}
