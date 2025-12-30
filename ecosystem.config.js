
module.exports = {
  apps: [{
    name: "quality-guard-pro",
    script: "./server/index.js",
    
    // 实例数量:
    // 'max' = 利用所有 CPU 核心 (集群模式)
    // 1 = 单实例 (建议: 如果你的应用涉及大量本地文件读写/锁，先用 1)
    instances: 1, 
    exec_mode: "fork", // 或者 "cluster" 如果 instances > 1

    // 自动重启设置
    autorestart: true,
    watch: false, // 生产环境通常关闭文件监控
    max_memory_restart: '1G', // 内存超过 1G 自动重启

    // 环境变量
    env: {
      NODE_ENV: "production",
      PORT: 3001
    },

    // 日志配置
    error_file: "./server/logs/pm2-error.log",
    out_file: "./server/logs/pm2-out.log",
    merge_logs: true,
    log_date_format: "YYYY-MM-DD HH:mm:ss"
  }]
}
