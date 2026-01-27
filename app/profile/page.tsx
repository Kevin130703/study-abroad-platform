"use client"

import { useAuth } from "@/components/auth-provider"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  User,
  MapPin,
  Mail,
  Calendar,
  Phone,
  GraduationCap,
  Globe,
  Camera,
  Save,
  X,
} from "lucide-react"
import Link from "next/link"
import { Navigation } from "@/components/navigation"

export default function ProfilePage() {
  const { user, isLoading, updateUser } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/auth/signin")
    }
  }, [user, isLoading, router])

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-50 to-pink-50">
      <Navigation />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Your Profile</h1>
          <p className="text-gray-600">Update your personal information and preferences</p>
        </div>

        {/* Profile Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Profile Information
            </CardTitle>
            <CardDescription>Update your personal details</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="personal" className="space-y-6">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="personal">Personal Info</TabsTrigger>
                <TabsTrigger value="preferences">Preferences</TabsTrigger>
                <TabsTrigger value="privacy">Privacy</TabsTrigger>
              </TabsList>

              {/* Personal Info Tab */}
              <TabsContent value="personal" className="space-y-6">
                {/* Avatar Upload */}
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <Avatar className="h-24 w-24 border-4 border-white shadow-sm">
                      <AvatarImage src={user.avatar || "/placeholder.svg"} />
                      <AvatarFallback className="text-2xl">
                        {user.firstName[0]}{user.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="absolute -bottom-2 -right-2 bg-cyan-600 text-white rounded-full h-8 w-8 p-0"
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex-1 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">First Name</Label>
                        <Input 
                          id="firstName" 
                          defaultValue={user.firstName} 
                          placeholder="Enter your first name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">Last Name</Label>
                        <Input 
                          id="lastName" 
                          defaultValue={user.lastName} 
                          placeholder="Enter your last name"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input 
                        id="email" 
                        type="email" 
                        defaultValue={user.email} 
                        placeholder="Enter your email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country">Country</Label>
                      <Select defaultValue={user.country}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select your country" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="China">China</SelectItem>
                          <SelectItem value="United States">United States</SelectItem>
                          <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                          <SelectItem value="Canada">Canada</SelectItem>
                          <SelectItem value="Australia">Australia</SelectItem>
                          <SelectItem value="Germany">Germany</SelectItem>
                          <SelectItem value="France">France</SelectItem>
                          <SelectItem value="Japan">Japan</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <CardTitle className="text-lg mb-4">Contact Information</CardTitle>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input 
                        id="phone" 
                        placeholder="Enter your phone number"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="location">Location</Label>
                      <Input 
                        id="location" 
                        placeholder="Enter your city or region"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <CardTitle className="text-lg mb-4">Academic Background</CardTitle>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="educationLevel">Highest Education Level</Label>
                      <Select defaultValue="">
                        <SelectTrigger>
                          <SelectValue placeholder="Select education level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high-school">High School</SelectItem>
                          <SelectItem value="bachelor">Bachelor's Degree</SelectItem>
                          <SelectItem value="master">Master's Degree</SelectItem>
                          <SelectItem value="phd">PhD</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fieldOfStudy">Field of Study</Label>
                      <Input 
                        id="fieldOfStudy" 
                        placeholder="Enter your field of study"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <Button variant="outline">Cancel</Button>
                  <Button>
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </Button>
                </div>
              </TabsContent>

              {/* Preferences Tab */}
              <TabsContent value="preferences" className="space-y-6">
                <CardTitle className="text-lg mb-4">Study Preferences</CardTitle>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Preferred Study Countries</Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {["United States", "United Kingdom", "Canada", "Australia", "Germany", "China"].map((country) => (
                        <div key={country} className="flex items-center space-x-2">
                          <Switch 
                            id={`country-${country.toLowerCase().replace(/\s+/g, '-')}`} 
                            defaultChecked={user.preferences.countries.includes(country)}
                          />
                          <label 
                            htmlFor={`country-${country.toLowerCase().replace(/\s+/g, '-')}`} 
                            className="text-sm"
                          >
                            {country}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Preferred Study Levels</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {["Undergraduate", "Postgraduate", "PhD"].map((level) => (
                        <div key={level} className="flex items-center space-x-2">
                          <Switch 
                            id={`level-${level.toLowerCase().replace(/\s+/g, '-')}`} 
                            defaultChecked={user.preferences.studyLevel.includes(level)}
                          />
                          <label 
                            htmlFor={`level-${level.toLowerCase().replace(/\s+/g, '-')}`} 
                            className="text-sm"
                          >
                            {level}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Preferred Subjects</Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {["Computer Science", "Business", "Engineering", "Medicine", "Finance", "Data Science"].map((subject) => (
                        <div key={subject} className="flex items-center space-x-2">
                          <Switch 
                            id={`subject-${subject.toLowerCase().replace(/\s+/g, '-')}`} 
                            defaultChecked={user.preferences.subjects.includes(subject)}
                          />
                          <label 
                            htmlFor={`subject-${subject.toLowerCase().replace(/\s+/g, '-')}`} 
                            className="text-sm"
                          >
                            {subject}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <CardTitle className="text-lg mb-4">Notification Preferences</CardTitle>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="emailNotifications">Email Notifications</Label>
                        <p className="text-sm text-gray-500">Receive updates via email</p>
                      </div>
                      <Switch id="emailNotifications" defaultChecked={true} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="appNotifications">App Notifications</Label>
                        <p className="text-sm text-gray-500">Receive notifications in the app</p>
                      </div>
                      <Switch id="appNotifications" defaultChecked={true} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="scholarshipAlerts">Scholarship Alerts</Label>
                        <p className="text-sm text-gray-500">Get notified about new scholarships</p>
                      </div>
                      <Switch id="scholarshipAlerts" defaultChecked={true} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="courseUpdates">Course Updates</Label>
                        <p className="text-sm text-gray-500">Get notified about course changes</p>
                      </div>
                      <Switch id="courseUpdates" defaultChecked={true} />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <Button variant="outline">Cancel</Button>
                  <Button>
                    <Save className="h-4 w-4 mr-2" />
                    Save Preferences
                  </Button>
                </div>
              </TabsContent>

              {/* Privacy Tab */}
              <TabsContent value="privacy" className="space-y-6">
                <CardTitle className="text-lg mb-4">Privacy Settings</CardTitle>
                <div className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="publicProfile">Public Profile</Label>
                        <p className="text-sm text-gray-500">Make your profile visible to other users</p>
                      </div>
                      <Switch id="publicProfile" defaultChecked={false} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="showEmail">Show Email</Label>
                        <p className="text-sm text-gray-500">Display your email address on your profile</p>
                      </div>
                      <Switch id="showEmail" defaultChecked={false} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="showPhone">Show Phone Number</Label>
                        <p className="text-sm text-gray-500">Display your phone number on your profile</p>
                      </div>
                      <Switch id="showPhone" defaultChecked={false} />
                    </div>
                  </div>

                  <div className="border-t border-gray-200 pt-6">
                    <CardTitle className="text-lg mb-4">Account Security</CardTitle>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="twoFactor">Two-Factor Authentication</Label>
                          <p className="text-sm text-gray-500">Add an extra layer of security to your account</p>
                        </div>
                        <Switch id="twoFactor" defaultChecked={false} />
                      </div>
                      <Button variant="outline" className="w-full justify-start">
                        Change Password
                      </Button>
                      <Button variant="outline" className="w-full justify-start">
                        Connected Accounts
                      </Button>
                    </div>
                  </div>

                  <div className="border-t border-gray-200 pt-6">
                    <CardTitle className="text-lg mb-4">Data Management</CardTitle>
                    <div className="space-y-4">
                      <Button variant="outline" className="w-full justify-start">
                        Export My Data
                      </Button>
                      <Button variant="outline" className="w-full justify-start text-red-600">
                        Delete My Account
                      </Button>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
