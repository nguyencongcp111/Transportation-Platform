import { Button, Stack, Text, Title } from '@mantine/core'

type ErrorFallbackProps = {
  title?: string
  titleOrder?: 1 | 2 | 3
  message: string
  onRetry?: () => void
}

export function ErrorFallback({
  title = 'Đã có lỗi xảy ra',
  titleOrder = 2,
  message,
  onRetry,
}: ErrorFallbackProps) {
  return (
    <Stack align="center" gap="sm" py="xl" ta="center">
      <Title order={titleOrder} size="h3" data-message-title>
        {title}
      </Title>
      <Text c="dimmed">{message}</Text>
      {onRetry && (
        <Button variant="light" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </Stack>
  )
}
