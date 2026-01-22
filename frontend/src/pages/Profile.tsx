import { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Building2,
  Camera,
  Save,
  Bell,
  Shield,
  Briefcase,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { usersApi } from '@/lib/api';

export default function ProfilePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    title: user?.role === 'manager' ? 'Presales Manager' : 'Presales Analyst',
    department: 'Presales',
    phone: '',
    bio: '',
  });

  const [preferences, setPreferences] = useState({
    notifications: {
      email_notifications: true,
      proposal_updates: true,
      team_activity: false,
      weekly_digest: false,
    },
    security: {
      two_factor_enabled: false,
      session_timeout_minutes: 60,
    },
  });

  const [isLoadingPreferences, setIsLoadingPreferences] = useState(false);

  // Load preferences on mount
  useEffect(() => {
    const loadPreferences = async () => {
      setIsLoadingPreferences(true);
      const { data, error } = await usersApi.getPreferences();
      if (data && !error) {
        setPreferences(data);
      }
      setIsLoadingPreferences(false);
    };
    loadPreferences();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updateData: any = {};
      if (formData.name !== user?.name) updateData.name = formData.name;
      if (formData.title) updateData.title = formData.title;
      if (formData.department) updateData.department = formData.department;
      if (formData.phone) updateData.phone = formData.phone;
      if (formData.bio) updateData.bio = formData.bio;

      const { data, error } = await usersApi.updateProfile(updateData);

      if (error) {
        toast.error(error);
      } else {
        toast.success('Profile updated successfully');
        setIsEditing(false);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreferenceChange = async (category: 'notifications' | 'security', key: string, value: any) => {
    const newPreferences = {
      ...preferences,
      [category]: {
        ...preferences[category],
        [key]: value,
      },
    };
    setPreferences(newPreferences);

    // Save to backend
    const { error } = await usersApi.updatePreferences({
      [category]: newPreferences[category],
    });

    if (error) {
      toast.error('Failed to update preferences');
      // Revert on error
      setPreferences(preferences);
    } else {
      toast.success('Preferences updated');
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  return (
    <div className="p-8 space-y-6 mesh-bg min-h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Profile</h1>
          <p className="text-muted-foreground mt-2">
            Manage your personal information and preferences
          </p>
        </div>
        {!isEditing ? (
          <Button variant="gradient" className="gap-2" onClick={() => setIsEditing(true)}>
            <User className="h-4 w-4" />
            Edit Profile
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsEditing(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button variant="gradient" className="gap-2" onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Profile Card */}
      <Card className="animate-slide-up" style={{ animationDelay: '100ms' }}>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            {/* Avatar Section */}
            <div className="relative group">
              <Avatar className="h-28 w-28 border-4 border-primary/20">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback className="text-2xl font-bold bg-gradient-to-br from-primary to-secondary text-white">
                  {getInitials(user?.name || 'User')}
                </AvatarFallback>
              </Avatar>
              {isEditing && (
                <button className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="h-6 w-6 text-white" />
                </button>
              )}
            </div>

            {/* Info Section */}
            <div className="flex-1 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div>
                  <h2 className="text-2xl font-bold">{user?.name}</h2>
                  <p className="text-muted-foreground">{formData.title}</p>
                </div>
                <Badge
                  variant="secondary"
                  className={cn(
                    "font-semibold capitalize",
                    user?.role === 'manager'
                      ? 'bg-primary/15 text-primary'
                      : 'bg-secondary/15 text-secondary'
                  )}
                >
                  {user?.role}
                </Badge>
              </div>

            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="animate-slide-up" style={{ animationDelay: '200ms' }}>
        <TabsList className="bg-muted/50 p-1 rounded-xl h-auto">
          {[
            { value: 'profile', label: 'Personal Info', icon: User },
            { value: 'notifications', label: 'Notifications', icon: Bell },
            { value: 'security', label: 'Security', icon: Shield },
          ].map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={cn(
                "rounded-lg px-4 py-2.5 gap-2 font-semibold transition-all",
                "data-[state=active]:bg-card data-[state=active]:shadow-md data-[state=active]:text-primary"
              )}
            >
              <tab.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profile" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl font-bold">Personal Information</CardTitle>
              <CardDescription>Update your personal details and contact information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="font-semibold">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10 rounded-xl h-11"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-semibold">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10 rounded-xl h-11"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-semibold">Job Title</Label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10 rounded-xl h-11"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-semibold">Department</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10 rounded-xl h-11"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="font-semibold">Bio</Label>
                <Textarea
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  disabled={!isEditing}
                  className="rounded-xl min-h-[100px]"
                  placeholder="Tell us about yourself..."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl font-bold">Notification Preferences</CardTitle>
              <CardDescription>Choose how you want to be notified</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoadingPreferences ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-primary/20 transition-all">
                    <div>
                      <p className="font-semibold">Email Notifications</p>
                      <p className="text-sm text-muted-foreground">Receive updates via email</p>
                    </div>
                    <Switch
                      checked={preferences.notifications.email_notifications}
                      onCheckedChange={(checked) => handlePreferenceChange('notifications', 'email_notifications', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-primary/20 transition-all">
                    <div>
                      <p className="font-semibold">Proposal Updates</p>
                      <p className="text-sm text-muted-foreground">Get notified when proposals are reviewed</p>
                    </div>
                    <Switch
                      checked={preferences.notifications.proposal_updates}
                      onCheckedChange={(checked) => handlePreferenceChange('notifications', 'proposal_updates', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-primary/20 transition-all">
                    <div>
                      <p className="font-semibold">Team Activity</p>
                      <p className="text-sm text-muted-foreground">Updates on team member actions</p>
                    </div>
                    <Switch
                      checked={preferences.notifications.team_activity}
                      onCheckedChange={(checked) => handlePreferenceChange('notifications', 'team_activity', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-primary/20 transition-all">
                    <div>
                      <p className="font-semibold">Weekly Digest</p>
                      <p className="text-sm text-muted-foreground">Weekly summary of activity</p>
                    </div>
                    <Switch
                      checked={preferences.notifications.weekly_digest}
                      onCheckedChange={(checked) => handlePreferenceChange('notifications', 'weekly_digest', checked)}
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl font-bold">Security Settings</CardTitle>
              <CardDescription>Manage your account security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-xl border border-border">
                  <div>
                    <p className="font-semibold">Password</p>
                    <p className="text-sm text-muted-foreground">Last changed 30 days ago</p>
                  </div>
                  <Button variant="outline" className="rounded-xl">
                    Change Password
                  </Button>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl border border-border">
                  <div>
                    <p className="font-semibold">Two-Factor Authentication</p>
                    <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                  </div>
                  <Badge variant="secondary" className="bg-warning/15 text-warning font-semibold">
                    Not Enabled
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl border border-border">
                  <div>
                    <p className="font-semibold">Active Sessions</p>
                    <p className="text-sm text-muted-foreground">Manage your active sessions</p>
                  </div>
                  <Button variant="outline" className="rounded-xl">
                    View Sessions
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}