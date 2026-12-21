import { Card } from '@mantine/core'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/shared/ui'
import { SearchForm } from '@/areas/customer/trips/SearchForm'
import { initialFromParams } from '@/areas/customer/trips/searchParams'

export function CustomerHomePage() {
  const [params] = useSearchParams()
  return (
    <>
      <PageHeader
        title="Trang chủ"
        description="Tìm chuyến xe khách, limousine theo tuyến và ngày đi."
      />
      <Card>
        <SearchForm initial={initialFromParams(params)} />
      </Card>
    </>
  )
}
