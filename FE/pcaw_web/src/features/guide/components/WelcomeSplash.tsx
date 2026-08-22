'use client'

import { useEffect, useRef } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Fade from '@mui/material/Fade'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import AppLogo from '@/components/icons/AppLogo'

interface WelcomeSplashProps {
    open: boolean
    onDone: () => void
}

const CONFETTI_COLORS = ['#2a78d6', '#184f95', '#1baf7a', '#ffc857', '#ff6b6b', '#ffffff']

interface Particle {
    x: number
    y: number
    vx: number
    vy: number
    size: number
    color: string
    rotation: number
    rotationSpeed: number
    shape: 0 | 1
}

export default function WelcomeSplash({ open, onDone }: WelcomeSplashProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const animationRef = useRef<number>(0)

    useEffect(() => {
        if (!open) return
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d')
        if (!canvas || !ctx) return

        const resize = () => {
            canvas.width = window.innerWidth
            canvas.height = window.innerHeight
        }
        resize()
        window.addEventListener('resize', resize)

        const particles: Particle[] = Array.from({ length: 160 }, () => ({
            x: Math.random() * canvas.width,
            y: -20 - Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 2,
            vy: 2 + Math.random() * 3,
            size: 6 + Math.random() * 6,
            color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 10,
            shape: Math.random() > 0.5 ? 1 : 0,
        }))

        let lastTime = performance.now()
        const draw = (time: number) => {
            const dt = Math.min((time - lastTime) / 16.67, 2)
            lastTime = time
            ctx.clearRect(0, 0, canvas.width, canvas.height)

            for (const p of particles) {
                p.x += p.vx * dt
                p.y += p.vy * dt
                p.vy += 0.02 * dt
                p.rotation += p.rotationSpeed * dt

                if (p.y > canvas.height + 20) {
                    p.y = -20
                    p.x = Math.random() * canvas.width
                    p.vy = 2 + Math.random() * 3
                }

                ctx.save()
                ctx.translate(p.x, p.y)
                ctx.rotate((p.rotation * Math.PI) / 180)
                ctx.fillStyle = p.color
                if (p.shape === 0) {
                    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
                } else {
                    ctx.beginPath()
                    ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.restore()
            }

            animationRef.current = requestAnimationFrame(draw)
        }
        animationRef.current = requestAnimationFrame(draw)

        return () => {
            cancelAnimationFrame(animationRef.current)
            window.removeEventListener('resize', resize)
        }
    }, [open])

    if (!open) return null

    return (
        <Fade in={open} timeout={400}>
            <Box
                sx={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 2000,
                    background: 'linear-gradient(135deg, #184f95 0%, #2a78d6 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                }}
            >
                <canvas
                    ref={canvasRef}
                    style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: 'none',
                    }}
                />
                <Box sx={{ position: 'relative', textAlign: 'center', px: 3, zIndex: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
                        <Box
                            sx={{
                                bgcolor: '#fff',
                                borderRadius: 3,
                                px: 2.5,
                                py: 1.5,
                                display: 'flex',
                                boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                            }}
                        >
                            <AppLogo height={40} />
                        </Box>
                    </Box>
                    <Typography
                        variant="h3"
                        sx={{ color: '#fff', fontWeight: 800, mb: 1.5, fontSize: { xs: 30, sm: 44 } }}
                    >
                        🎉 Chào mừng bạn đến với PCAW!
                    </Typography>
                    <Typography
                        variant="h6"
                        sx={{
                            color: 'rgba(255,255,255,0.85)',
                            fontWeight: 400,
                            mb: 4,
                            maxWidth: 520,
                            mx: 'auto',
                        }}
                    >
                        Trợ lý quản lý lịch cá nhân qua Discord — đồng bộ Google Calendar, Google Sheet và
                        iPhone.
                    </Typography>
                    <Button
                        variant="contained"
                        size="large"
                        onClick={onDone}
                        endIcon={<ArrowForwardIcon />}
                        sx={{
                            bgcolor: '#fff',
                            color: '#184f95',
                            fontWeight: 700,
                            px: 4,
                            py: 1.5,
                            borderRadius: 3,
                            '&:hover': { bgcolor: 'rgba(255,255,255,0.9)' },
                        }}
                    >
                        Bắt đầu khám phá
                    </Button>

                    <Typography
                        variant="caption"
                        sx={{ display: 'block', color: 'rgba(255,255,255,0.6)', mt: 4 }}
                    >
                        Đây là dự án cá nhân, phục vụ công việc hằng ngày, thuộc quyền sở hữu và phát triển
                        bởi LMP.
                    </Typography>
                </Box>
            </Box>
        </Fade>
    )
}
