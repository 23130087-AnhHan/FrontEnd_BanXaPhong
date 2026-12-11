import { createGatewayServer } from './gatewayApp.ts'

const server = createGatewayServer()
server.on('error', (error) => {
  console.error('Không khởi động được cổng API:', error.message)
  process.exitCode = 1
})
server.listen(3004, '127.0.0.1', () => {
  console.log('Cổng API chung: http://127.0.0.1:3004')
  console.log('Kiểm tra dịch vụ: /api/health')
})
