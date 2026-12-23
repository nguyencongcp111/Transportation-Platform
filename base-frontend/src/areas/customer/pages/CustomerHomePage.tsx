import { Card, Stack, Text, Title } from '@mantine/core'
import { useSearchParams } from 'react-router'
import { SearchForm } from '@/areas/customer/trips/SearchForm'
import { initialFromParams } from '@/areas/customer/trips/searchParams'
import classes from './CustomerHomePage.module.css'

export function CustomerHomePage() {
  const [params] = useSearchParams()
  return (
    <div className={classes.page}>
      <Stack gap={8} mb="lg" ta="center">
        <Title order={1} fz={{ base: 28, sm: 36 }}>
          Tìm chuyến xe
        </Title>
        <Text c="dimmed">Tìm chuyến xe khách, limousine theo tuyến và ngày đi.</Text>
      </Stack>
      <Card radius={20} p={{ base: 20, sm: 28 }} shadow="lg">
        <SearchForm initial={initialFromParams(params)} />
      </Card>
    </div>
  )
}
