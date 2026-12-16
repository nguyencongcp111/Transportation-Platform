import { EmptyState, PageHeader } from '@/shared/ui'

export function SupportDashboardPage() {
  return (
    <>
      <PageHeader title="Tổng quan" />
      <EmptyState
        title="Chưa có dữ liệu"
        description="Nội dung của khu vực này sẽ được xây dựng ở các sprint sau."
      />
    </>
  )
}
