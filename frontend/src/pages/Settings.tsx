import { useState, useEffect } from 'react';
import { Users, Database, Settings as SettingsIcon, Plus, Loader2, Trash2, BarChart3, Building } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { usersApi, configApi } from '@/lib/api';

interface TeamUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
}

export default function SettingsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';
  const [activeTab, setActiveTab] = useState(isManager ? 'company' : 'preferences');
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [showAddUserDialog, setShowAddUserDialog] = useState(false);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'analyst' });

  // RAG Config State
  const [ragConfig, setRagConfig] = useState({
    embedding_model: 'text-embedding-ada-002',
    top_k: 5,
    auto_reindex: true
  });
  const [isSavingRag, setIsSavingRag] = useState(false);

  // Analytics Config State
  const [analyticsConfig, setAnalyticsConfig] = useState({
    avg_project_value: 100000,
    currency: 'USD'
  });
  const [isSavingAnalytics, setIsSavingAnalytics] = useState(false);

  // Organization (Company) Config State
  const [orgConfig, setOrgConfig] = useState({
    company_name: '',
    tagline: '',
    contact_email: '',
    contact_phone: '',
    address: ''
  });
  const [isSavingOrg, setIsSavingOrg] = useState(false);

  // Fetch configs
  useEffect(() => {
    if (isManager) {
      const loadConfigs = async () => {
        try {
          const [ragRes, analyticsRes, orgRes] = await Promise.all([
            configApi.getRag(),
            configApi.getAnalytics(),
            configApi.getOrganization()
          ]);
          if (ragRes.data) setRagConfig(ragRes.data);
          if (analyticsRes.data) setAnalyticsConfig(prev => ({ ...prev, ...analyticsRes.data }));
          if (orgRes.data) setOrgConfig(prev => ({ ...prev, ...orgRes.data }));
        } catch (error) {
          console.error('Failed to load configs', error);
        }
      };
      loadConfigs();
    }
  }, [isManager]);

  const handleSaveRagConfig = async () => {
    setIsSavingRag(true);
    try {
      await configApi.updateRag(ragConfig);
      toast.success('RAG configuration saved');
    } catch (error) {
      toast.error('Failed to save configuration');
    } finally {
      setIsSavingRag(false);
    }
  };

  const handleSaveAnalyticsConfig = async () => {
    setIsSavingAnalytics(true);
    try {
      await configApi.updateAnalytics(analyticsConfig);
      toast.success('Analytics configuration saved');
    } catch (error) {
      toast.error('Failed to save configuration');
    } finally {
      setIsSavingAnalytics(false);
    }
  };

  const handleSaveOrgConfig = async () => {
    setIsSavingOrg(true);
    try {
      await configApi.updateOrganization(orgConfig);
      toast.success('Company details saved');
    } catch (error) {
      toast.error('Failed to save company details');
    } finally {
      setIsSavingOrg(false);
    }
  };

  // Fetch users from backend when manager views users tab
  useEffect(() => {
    if (isManager) {
      const fetchUsers = async () => {
        setIsLoadingUsers(true);
        const { data, error } = await usersApi.list();
        if (data && !error) {
          setUsers(data.map((u: any) => ({
            id: u.id,
            name: u.name || u.email,
            email: u.email,
            role: u.role || 'analyst',
            avatar: u.avatar || (u.name || u.email).split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2),
          })));
        } else if (error) {
          toast.error('Failed to load users');
        }
        setIsLoadingUsers(false);
      };
      fetchUsers();
    }
  }, [isManager]);

  const handleAddUser = async () => {
    if (!newUser.email || !newUser.name || !newUser.password) {
      toast.error('Please fill all fields');
      return;
    }
    setIsAddingUser(true);
    const { data, error } = await usersApi.create(newUser);
    if (error) {
      toast.error(error);
    } else if (data) {
      toast.success(`User ${data.name} created successfully`);
      setUsers(prev => [...prev, {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        avatar: data.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2),
      }]);
      setShowAddUserDialog(false);
      setNewUser({ name: '', email: '', password: '', role: 'analyst' });
    }
    setIsAddingUser(false);
  };

  const handleDeleteUser = async (userId: string) => {
    setDeletingUserId(userId);
    const { error } = await usersApi.delete(userId);
    if (error) {
      toast.error(error);
    } else {
      toast.success('User removed successfully');
      setUsers(prev => prev.filter(u => u.id !== userId));
    }
    setDeletingUserId(null);
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    const { error } = await usersApi.updateRole(userId, newRole);
    if (error) {
      toast.error(error);
    } else {
      toast.success('Role updated successfully');
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
    }
  };

  // Tabs available for managers only (analysts use Profile page for preferences)
  const managerTabs = [
    { value: 'company', label: 'Company', icon: Building },
    { value: 'users', label: 'Users & Roles', icon: Users },
    { value: 'analytics', label: 'Analytics', icon: BarChart3 },
    { value: 'rag', label: 'RAG Config', icon: Database },
  ];

  return (
    <div className="p-8 space-y-8 mesh-bg min-h-full">
      <div className="animate-slide-up">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold">Settings</h1>
          <Badge
            variant="secondary"
            className={cn(
              "font-semibold capitalize",
              isManager ? 'bg-primary/15 text-primary' : 'bg-secondary/15 text-secondary'
            )}
          >
            {user?.role}
          </Badge>
        </div>
        <p className="text-muted-foreground mt-2">
          {isManager
            ? 'Manage users, API keys, and system configuration'
            : 'Customize your workspace preferences'}
        </p>
      </div>

      {!isManager ? (
        <Card className="animate-slide-up" style={{ animationDelay: '100ms' }}>
          <CardContent className="p-12 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center mx-auto">
                <SettingsIcon className="h-10 w-10 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">Settings Moved to Profile</h2>
                <p className="text-muted-foreground">
                  All user preferences and settings can now be managed from your Profile page.
                </p>
              </div>
              <Button variant="gradient" onClick={() => window.location.href = '/profile'}>
                Go to Profile
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="animate-slide-up" style={{ animationDelay: '100ms' }}>
          <TabsList className="bg-muted/50 p-1 rounded-xl h-auto">
            {managerTabs.map((tab) => (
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

          {/* Manager-only: Company Tab */}
          {isManager && (
            <TabsContent value="company" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-bold">Company Details</CardTitle>
                  <CardDescription>
                    Configure your company information for proposals and PDF exports
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="company_name">Company Name</Label>
                      <Input
                        id="company_name"
                        placeholder="Your Company Name"
                        value={orgConfig.company_name}
                        onChange={(e) => setOrgConfig({ ...orgConfig, company_name: e.target.value })}
                      />
                      <p className="text-xs text-muted-foreground">
                        This will appear on proposal cover pages and headers
                      </p>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="tagline">Tagline / Description</Label>
                      <Input
                        id="tagline"
                        placeholder="Your company tagline or brief description"
                        value={orgConfig.tagline}
                        onChange={(e) => setOrgConfig({ ...orgConfig, tagline: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact_email">Contact Email</Label>
                      <Input
                        id="contact_email"
                        type="email"
                        placeholder="contact@company.com"
                        value={orgConfig.contact_email}
                        onChange={(e) => setOrgConfig({ ...orgConfig, contact_email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact_phone">Contact Phone</Label>
                      <Input
                        id="contact_phone"
                        placeholder="+1 (555) 123-4567"
                        value={orgConfig.contact_phone}
                        onChange={(e) => setOrgConfig({ ...orgConfig, contact_phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Input
                        id="address"
                        placeholder="123 Business Ave, Suite 100, City, State 12345"
                        value={orgConfig.address}
                        onChange={(e) => setOrgConfig({ ...orgConfig, address: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      variant="gradient"
                      onClick={handleSaveOrgConfig}
                      disabled={isSavingOrg}
                      className="gap-2"
                    >
                      {isSavingOrg ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Company Details'
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Manager-only: Users Tab */}
          {isManager && (
            <TabsContent value="users" className="mt-6 space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold">Team Members</CardTitle>
                    <CardDescription>Manage user access and roles</CardDescription>
                  </div>
                  <Dialog open={showAddUserDialog} onOpenChange={setShowAddUserDialog}>
                    <DialogTrigger asChild>
                      <Button variant="gradient" className="gap-2">
                        <Plus className="h-4 w-4" />
                        Add User
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle>Add New User</DialogTitle>
                        <DialogDescription>Create a new team member account</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">Full Name</Label>
                          <Input
                            id="name"
                            placeholder="John Doe"
                            value={newUser.name}
                            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="john@company.com"
                            value={newUser.email}
                            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="password">Password</Label>
                          <Input
                            id="password"
                            type="password"
                            placeholder="Min. 6 characters"
                            value={newUser.password}
                            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Role</Label>
                          <Select value={newUser.role} onValueChange={(v) => setNewUser({ ...newUser, role: v })}>
                            <SelectTrigger className="rounded-xl">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="analyst">Analyst</SelectItem>
                              <SelectItem value="manager">Manager</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setShowAddUserDialog(false)}>Cancel</Button>
                        <Button variant="gradient" onClick={handleAddUser} disabled={isAddingUser}>
                          {isAddingUser ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                          Create User
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent>
                  {isLoadingUsers ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  ) : users.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No users found
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {users.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between p-4 rounded-xl border border-border hover:border-primary/20 hover:bg-muted/30 transition-all"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm">
                              {u.avatar}
                            </div>
                            <div>
                              <p className="font-semibold">{u.name}</p>
                              <p className="text-sm text-muted-foreground">{u.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <Select
                              value={u.role}
                              onValueChange={(newRole) => handleRoleChange(u.id, newRole)}
                              disabled={u.id === user?.id}
                            >
                              <SelectTrigger className="w-32 rounded-xl">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl">
                                <SelectItem value="analyst" className="rounded-lg">Analyst</SelectItem>
                                <SelectItem value="manager" className="rounded-lg">Manager</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteUser(u.id)}
                              disabled={deletingUserId === u.id || u.id === user?.id}
                            >
                              {deletingUserId === u.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}



          {/* Manager-only: Analytics Config Tab */}
          {isManager && (
            <TabsContent value="analytics" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-bold">Analytics Configuration</CardTitle>
                  <CardDescription>Configure financial metrics and reporting defaults</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="font-semibold" htmlFor="avgProjectValue">Avg. Project Value</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input
                          id="avgProjectValue"
                          type="number"
                          value={analyticsConfig.avg_project_value}
                          onChange={(e) => setAnalyticsConfig({ ...analyticsConfig, avg_project_value: parseInt(e.target.value) || 0 })}
                          className="pl-7 rounded-xl h-11"
                          placeholder="100000"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">Used to calculate potential revenue in dashboards</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold">Currency</Label>
                      <Select
                        value={analyticsConfig.currency}
                        onValueChange={(v) => setAnalyticsConfig({ ...analyticsConfig, currency: v })}
                      >
                        <SelectTrigger className="rounded-xl h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="USD" className="rounded-lg">USD ($)</SelectItem>
                          <SelectItem value="EUR" className="rounded-lg">EUR (€)</SelectItem>
                          <SelectItem value="GBP" className="rounded-lg">GBP (£)</SelectItem>
                          <SelectItem value="INR" className="rounded-lg">INR (₹)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex justify-end pt-2">
                    <Button variant="gradient" onClick={handleSaveAnalyticsConfig} disabled={isSavingAnalytics}>
                      {isSavingAnalytics ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Save Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Manager-only: RAG Config Tab */}
          {isManager && (
            <TabsContent value="rag" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-bold">RAG Configuration</CardTitle>
                  <CardDescription>Configure retrieval augmented generation settings</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="font-semibold">Embedding Model</Label>
                      <Select
                        value={ragConfig.embedding_model}
                        onValueChange={(v) => setRagConfig({ ...ragConfig, embedding_model: v })}
                      >
                        <SelectTrigger className="rounded-xl h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="text-embedding-ada-002" className="rounded-lg">text-embedding-ada-002</SelectItem>
                          <SelectItem value="text-embedding-3-small" className="rounded-lg">text-embedding-3-small</SelectItem>
                          <SelectItem value="text-embedding-3-large" className="rounded-lg">text-embedding-3-large</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold">Top K Results</Label>
                      <Input
                        type="number"
                        value={ragConfig.top_k}
                        onChange={(e) => setRagConfig({ ...ragConfig, top_k: parseInt(e.target.value) || 5 })}
                        className="rounded-xl h-11"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl border border-border">
                    <div>
                      <Label className="font-semibold">Auto-reindex on upload</Label>
                      <p className="text-sm text-muted-foreground mt-1">Automatically update vector database when new documents are uploaded</p>
                    </div>
                    <Switch
                      checked={ragConfig.auto_reindex}
                      onCheckedChange={(c) => setRagConfig({ ...ragConfig, auto_reindex: c })}
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <Button variant="gradient" onClick={handleSaveRagConfig} disabled={isSavingRag}>
                      {isSavingRag ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Save Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}


        </Tabs>
      )}
    </div>
  );
}