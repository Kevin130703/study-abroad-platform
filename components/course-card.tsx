"use client"

import { Star, MapPin, Clock, BookOpen, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface Course {
  id: number
  title: string
  university: string
  location: string
  country: string
  level: string
  subject: string
  duration: string
  fee: number
  currency: string
  rating: number
  reviews: number
  description: string
  startDate: string
  applicationDeadline: string
  requirements: string[]
}

// CourseCard组件，展示课程的关键信息和操作按钮
interface CourseCardProps {
  course: Course
  onSave?: (courseId: number) => void
  onCompare?: (courseId: number) => void
  onViewDetails?: (courseId: number) => void
  isInComparison?: boolean
}

// 课程卡片组件，展示课程信息并提供交互功能
export function CourseCard({ course, onSave, onCompare, onViewDetails, isInComparison = false }: CourseCardProps) {
  const router = useRouter()
  const [isComparing, setIsComparing] = useState(false)
  const [compareMessage, setCompareMessage] = useState<string | null>(null)
  const [compareMessageType, setCompareMessageType] = useState<'success' | 'error' | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveMessageType, setSaveMessageType] = useState<'success' | 'error' | null>(null)

  const handleViewDetails = () => {
    if (onViewDetails) {
      onViewDetails(course.id)
    } else {
      router.push(`/courses/${course.id}`)
    }
  }

  // 处理用户点击大学名称时的导航逻辑
  const handleUniversityClick = () => {
    // Extract university ID from name (in real app, this would be passed as prop)
    const universityId = course.university
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
    router.push(`/universities/${universityId}`)
  }

  // 处理添加到比较列表
  const handleCompare = async () => {
    if (isComparing || isInComparison) return
    
    setIsComparing(true)
    setCompareMessage(null)
    
    try {
      const result = await new Promise(resolve => {
        const res = onCompare?.(course.id)
        // 模拟API调用延迟，实际项目中可以移除
        setTimeout(() => resolve(res), 500)
      })
      
      if (result && 'error' in result) {
        setCompareMessageType('error')
        setCompareMessage(result.error || 'Failed to add course to comparison list')
      } else {
        setCompareMessageType('success')
        setCompareMessage('Course added to comparison list!')
      }
      
      // 3秒后清除消息
      setTimeout(() => {
        setCompareMessage(null)
        setCompareMessageType(null)
      }, 3000)
    } catch (error) {
      setCompareMessageType('error')
      setCompareMessage('Failed to add course to comparison list')
      
      // 3秒后清除消息
      setTimeout(() => {
        setCompareMessage(null)
        setCompareMessageType(null)
      }, 3000)
    } finally {
      setIsComparing(false)
    }
  }

  // 处理保存课程
  const handleSave = async () => {
    if (isSaving) return
    
    setIsSaving(true)
    setSaveMessage(null)
    
    try {
      const result = await new Promise(resolve => {
        const res = onSave?.(course.id)
        // 模拟API调用延迟，实际项目中可以移除
        setTimeout(() => resolve(res), 500)
      })
      
      if (result && 'error' in result) {
        setSaveMessageType('error')
        setSaveMessage(result.error || 'Failed to save course')
      } else {
        setSaveMessageType('success')
        setSaveMessage('Course saved successfully!')
      }
      
      // 3秒后清除消息
      setTimeout(() => {
        setSaveMessage(null)
        setSaveMessageType(null)
      }, 3000)
    } catch (error) {
      setSaveMessageType('error')
      setSaveMessage('Failed to save course')
      
      // 3秒后清除消息
      setTimeout(() => {
        setSaveMessage(null)
        setSaveMessageType(null)
      }, 3000)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="hover:shadow-lg transition-shadow relative">
      <CardContent className="p-6">
        {(compareMessage || saveMessage) && (
          <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-sm font-medium ${(compareMessageType === 'success' || saveMessageType === 'success') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
            {compareMessage || saveMessage}
          </div>
        )}
        
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between">
                <h3
                  className="text-xl font-semibold font-serif leading-tight cursor-pointer hover:text-cyan-600 transition-colors"
                  onClick={handleViewDetails}
                >
                  {course.title}
                </h3>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Star className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p
                className="text-primary font-medium cursor-pointer hover:text-cyan-700 transition-colors"
                onClick={handleUniversityClick}
              >
                {course.university}
              </p>
              <div className="flex items-center text-sm text-muted-foreground">
                <MapPin className="h-3 w-3 mr-1" />
                {course.location}
              </div>
            </div>

            <p className="text-muted-foreground leading-relaxed">{course.description}</p>

            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{course.level}</Badge>
              <Badge variant="outline">{course.subject}</Badge>
              <div className="flex items-center text-sm">
                <Star className="h-3 w-3 text-yellow-500 mr-1" />
                {course.rating} ({course.reviews} reviews)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center">
                <Clock className="h-3 w-3 mr-2 text-muted-foreground" />
                Duration: {course.duration}
              </div>
              <div className="flex items-center">
                <BookOpen className="h-3 w-3 mr-2 text-muted-foreground" />
                Start: {course.startDate}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">
                {course.currency} ${course.fee.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">per year</p>
            </div>

            <div className="space-y-2">
              <Button className="w-full" onClick={handleViewDetails}>
                View Details
              </Button>
              
              {isInComparison ? (
                <Button variant="outline" className="w-full bg-green-50 border-green-300 text-green-700" disabled>
                  <Check className="h-4 w-4 mr-2" />
                  Added to Compare
                </Button>
              ) : (
                <Button 
                  variant="outline" 
                  className="w-full bg-transparent" 
                  onClick={handleCompare}
                  disabled={isComparing}
                >
                  {isComparing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    'Add to Compare'
                  )}
                </Button>
              )}
              
              <Button 
                variant="ghost" 
                className="w-full" 
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Course'
                )}
              </Button>
            </div>

            <div className="text-xs text-muted-foreground">
              <p className="font-medium mb-1">Requirements:</p>
              <ul className="space-y-1 max-h-[100px] overflow-hidden">
                {course.requirements.slice(0, 5).map((req, index) => (
                  <li key={index} className="line-clamp-1">• {req}</li>
                ))}
                {course.requirements.length > 5 && <li>• +{course.requirements.length - 5} more</li>}
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
