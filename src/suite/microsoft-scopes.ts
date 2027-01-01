// What Plot asks Microsoft for when it opens OneDrive, SharePoint and Excel files.
// Its own file, so the Microsoft code can read it without loading the suite sign-in (#825).
export const microsoftGraphScopes = "User.Read Files.ReadWrite.All Sites.ReadWrite.All offline_access";
