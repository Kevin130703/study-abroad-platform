"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { loginUser, registerUser, getCurrentUser, addToFavorites, removeFromFavorites, addToComparisons, removeFromComparisons, clearComparisons } from "@/lib/api"

interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  country: string
  avatar?: string
  savedCourses: string[]
  comparedCourses: string[]
  preferences: {
    subjects: string[]
    countries: string[]
    studyLevel: string[]
  }
  token?: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (userData: any) => Promise<void>
  signOut: () => void
  updateUser: (userData: Partial<User>) => void
  saveCourse: (courseId: string) => void
  removeSavedCourse: (courseId: string) => void
  addToComparison: (courseId: string) => void
  removeFromComparison: (courseId: string) => void
  clearComparison: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// AuthProvider组件，管理用户认证状态和相关操作
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

 // 初始化时检查用户的认证状态
  useEffect(() => {
    const checkAuth = async () => {
      const savedUser = localStorage.getItem("studyabroad_user")
      if (savedUser) {
        try {
          const userData = JSON.parse(savedUser)
          if (userData.token) {
            // 验证token是否仍然有效
            const userResponse = await getCurrentUser(userData.token)
            if (!userResponse.error && userResponse.data) {
              setUser({
                ...userData,
                ...userResponse.data.user,
                token: userData.token,
              })
            } else {
              // Token无效，清除本地存储
              localStorage.removeItem("studyabroad_user")
            }
          }
        } catch (error) {
          console.error("Auth check error:", error)
          localStorage.removeItem("studyabroad_user")
        }
      }
      setIsLoading(false)
    }

    checkAuth()
  }, [])

  // 模拟用户登录
  const signIn = async (email: string, password: string) => {
    setIsLoading(true)

    try {
      // 调用真实的登录API
      const response = await loginUser({ email, password })

      if (response.error || !response.token) {
        setIsLoading(false)
        throw new Error(response.message || 'Login failed')
      }

      // 创建用户对象
      const userData: User = {
        id: response.user?.id.toString() || '',
        email: response.user?.email || email,
        firstName: response.user?.full_name?.split(' ')[0] || 'User',
        lastName: response.user?.full_name?.split(' ')[1] || '',
        country: response.user?.country || 'Unknown',
        savedCourses: [],
        comparedCourses: [],
        preferences: {
          subjects: [],
          countries: [],
          studyLevel: [],
        },
        token: response.token,
      }

      setUser(userData)
      localStorage.setItem("studyabroad_user", JSON.stringify(userData))
      setIsLoading(false)
    } catch (error) {
      setIsLoading(false)
      throw error
    }
  }

  // 模拟用户注册
  const signUp = async (userData: any) => {
    setIsLoading(true)

    try {
      // 调用真实的注册API
      const response = await registerUser(userData)

      if (response.error || !response.token) {
        setIsLoading(false)
        throw new Error(response.message || 'Registration failed')
      }

      // 创建用户对象
      const newUser: User = {
        id: response.user?.id.toString() || Date.now().toString(),
        email: response.user?.email || userData.email,
        firstName: response.user?.full_name?.split(' ')[0] || userData.firstName,
        lastName: response.user?.full_name?.split(' ')[1] || userData.lastName,
        country: response.user?.country || userData.country,
        savedCourses: [],
        comparedCourses: [],
        preferences: {
          subjects: [],
          countries: [userData.country],
          studyLevel: [],
        },
        token: response.token,
      }

      setUser(newUser)
      localStorage.setItem("studyabroad_user", JSON.stringify(newUser))
      setIsLoading(false)
    } catch (error) {
      setIsLoading(false)
      throw error
    }
  }

  // 用户登出
  const signOut = () => {
    setUser(null)
    localStorage.removeItem("studyabroad_user")
  }

  // 更新用户信息
  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData }
      setUser(updatedUser)
      localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
    }
  }

  // 保存课程到用户收藏
  const saveCourse = async (courseId: string) => {
    if (user && user.token) {
      // 检查课程是否已经在收藏列表中
      if (user.savedCourses.includes(courseId)) {
        console.log("Course already in saved list")
        return { error: "Course already in saved list" }
      }
      
      try {
        const response = await addToFavorites(courseId, user.token)
        if (!response.error) {
          const updatedUser = {
            ...user,
            savedCourses: [...user.savedCourses, courseId],
          }
          setUser(updatedUser)
          localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
          return { success: true }
        } else {
          console.error("Save course error:", response.error)
          return { error: response.error }
        }
      } catch (error) {
        console.error("Save course error:", error)
        return { error: "Failed to save course" }
      }
    } else {
      console.log("User not authenticated")
      return { error: "User not authenticated" }
    }
  }

  // 从用户收藏中移除课程
  const removeSavedCourse = async (courseId: string) => {
    if (user && user.token) {
      try {
        const response = await removeFromFavorites(courseId, user.token)
        if (!response.error) {
          const updatedUser = {
            ...user,
            savedCourses: user.savedCourses.filter((id) => id !== courseId),
          }
          setUser(updatedUser)
          localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
        }
      } catch (error) {
        console.error("Remove saved course error:", error)
      }
    }
  }

  // 添加课程到对比列表
  const addToComparison = async (courseId: string) => {
    if (user && user.token) {
      // 检查课程是否已经在比较列表中
      if (user.comparedCourses.includes(courseId)) {
        console.log("Course already in comparison list")
        return { error: "Course already in comparison list" }
      }
      
      // 检查比较列表是否已达到上限（4个）
      if (user.comparedCourses.length >= 4) {
        console.log("Comparison list is full (maximum 4 courses)")
        return { error: "Comparison list is full (maximum 4 courses)" }
      }
      
      try {
        const response = await addToComparisons(courseId, user.token)
        if (!response.error) {
          const updatedUser = {
            ...user,
            comparedCourses: [...user.comparedCourses, courseId],
          }
          setUser(updatedUser)
          localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
          return { success: true }
        } else {
          console.error("Add to comparison error:", response.error)
          return { error: response.error }
        }
      } catch (error) {
        console.error("Add to comparison error:", error)
        return { error: "Failed to add course to comparison list" }
      }
    } else {
      console.log("User not authenticated")
      return { error: "User not authenticated" }
    }
  }

  //  从对比列表中移除课程
  const removeFromComparison = async (courseId: string) => {
    if (user && user.token) {
      try {
        const response = await removeFromComparisons(courseId, user.token)
        if (!response.error) {
          const updatedUser = {
            ...user,
            comparedCourses: user.comparedCourses.filter((id) => id !== courseId),
          }
          setUser(updatedUser)
          localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
        }
      } catch (error) {
        console.error("Remove from comparison error:", error)
      }
    }
  }

  // 清空对比列表
  const clearComparison = async () => {
    if (user && user.token) {
      try {
        const response = await clearComparisons(user.token)
        if (!response.error) {
          const updatedUser = {
            ...user,
            comparedCourses: [],
          }
          setUser(updatedUser)
          localStorage.setItem("studyabroad_user", JSON.stringify(updatedUser))
        }
      } catch (error) {
        console.error("Clear comparison error:", error)
      }
    }
  }

  // 提供给子组件的上下文值
  const value = {
    user,
    isLoading,
    signIn,
    signUp,
    signOut,
    updateUser,
    saveCourse,
    removeSavedCourse,
    addToComparison,
    removeFromComparison,
    clearComparison,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// 自定义hook，方便在组件中使用AuthContext
export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
