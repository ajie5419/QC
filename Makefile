.PHONY: help dev-up dev-down dev-logs prod-up prod-down prod-logs clean

help:
	@echo "可用命令:"
	@echo "  dev-up     启动开发环境"
	@echo "  dev-down   停止开发环境"
	@echo "  dev-logs   查看开发环境日志"
	@echo "  prod-up    启动生产环境"
	@echo "  prod-down  停止生产环境"
	@echo "  prod-logs  查看生产环境日志"
	@echo "  clean      清理所有环境"
	@echo "  help       显示此帮助"

dev-up:
	docker-compose -f docker-compose.dev.yml up -d

dev-down:
	docker-compose -f docker-compose.dev.yml down

dev-logs:
	docker-compose -f docker-compose.dev.yml logs -f

dev-build:
	docker-compose -f docker-compose.dev.yml build

dev-restart:
	docker-compose -f docker-compose.dev.yml restart

prod-up:
	docker-compose up -d

prod-down:
	docker-compose down

prod-logs:
	docker-compose logs -f

prod-build:
	docker-compose build

prod-restart:
	docker-compose restart

clean:
	@echo "停止开发环境..."
	@docker-compose -f docker-compose.dev.yml down -v 2>/dev/null || true
	@echo "停止生产环境..."
	@docker-compose down -v 2>/dev/null || true
	@echo "清理未使用的镜像..."
	@docker image prune -f 2>/dev/null || true
	@echo "清理完成"

status:
	@echo "=== 当前运行容器 ==="
	@docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep quality_ || echo "没有 quality 相关容器运行"
