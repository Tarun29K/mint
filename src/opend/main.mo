import Principal "mo:base/Principal";
import Debug "mo:base/Debug";
import Cycles "mo:base/ExperimentalCycles";
import NFTActorClass "../nft/nft";
import HashMap "mo:base/HashMap";
import List "mo:base/List";
import Iter "mo:base/Iter";

actor OpenD {

    private type Listing = {
        itemOwner: Principal;
        itemPrice: Nat;
    };
    
    var mapOfNFTs = HashMap.HashMap<Principal, NFTActorClass.NFT>(1, Principal.equal, Principal.hash);
    var mapOfOwners = HashMap.HashMap<Principal, List.List<Principal>>(1, Principal.equal, Principal.hash);
    var mapOfListings = HashMap.HashMap<Principal, Listing>(1, Principal.equal, Principal.hash);

    public shared(msg) func mint(imgData: [Nat8], name: Text) : async Principal {
        let owner : Principal = msg.caller;

        Debug.print(debug_show(Cycles.balance()));
        Cycles.add(100_500_000_000);

        let newNFT = await NFTActorClass.NFT(name, owner, imgData);
        let newNFTPrincipal = await newNFT.getCanisterId();

        Debug.print(debug_show(Cycles.balance()));

        mapOfNFTs.put(newNFTPrincipal, newNFT);
        addToOwnershipMap(owner, newNFTPrincipal);

        return newNFTPrincipal;
    };

    private func addToOwnershipMap(owner : Principal, nftId : Principal) {
        var ownedNFTs : List.List<Principal> = switch (mapOfOwners.get(owner)) {
            case null List.nil<Principal>();
            case (?result) result;
        };

        ownedNFTs := List.push(nftId, ownedNFTs);
        mapOfOwners.put(owner, ownedNFTs);
    };

    public query func getOwnedNFTs(user : Principal) : async [Principal] {
        var userNFTs : List.List<Principal> = switch (mapOfOwners.get(user)) {
            case null List.nil<Principal>();
            case (?result) result;
        };

        return List.toArray(userNFTs);
    };

    public query func getListedNFTs() : async [Principal] {
        let ids = Iter.toArray(mapOfListings.keys());
        return ids;
    };

    public shared(msg) func listItem(itemId : Principal, price : Nat) : async Text {
        var item : NFTActorClass.NFT = switch (mapOfNFTs.get(itemId)) {
            case null return "NFT doesn't exist !";
            case (?result) result;
        };

        let owner = await item.getOwner();
        if(Principal.equal(owner, msg.caller)) {
            let newListing : Listing = {
                itemOwner = owner;
                itemPrice = price;
            };
            mapOfListings.put(itemId, newListing);
            return "Success !";
        
        } else {
            return "You don't own this NFT ! >:(";
        };
    };

    public query func getOpenDCanisterID() : async Principal {
        return Principal.fromActor(OpenD);
    };

    public query func isListed(itemId : Principal) : async Bool {
        if(mapOfListings.get(itemId) == null) {
            return false;
        } else {
            return true;
        };
    };

    public query func getOriginalOwner(itemId : Principal) : async Principal {
        var listing : Listing = switch(mapOfListings.get(itemId)) {
            case null return Principal.fromText("");
            case (?result) result;
        };

        return listing.itemOwner;
    };

    public query func getListedNFTPrice(itemId : Principal) : async Nat {
        var listing : Listing = switch(mapOfListings.get(itemId)) {
            case null return 0;
            case (?result) result;
        };

        return listing.itemPrice;
    };

    public shared(msg) func completePurchase(itemId : Principal, sellerId : Principal, buyerId : Principal) : async Text {
        var purchasedNFT : NFTActorClass.NFT =  switch (mapOfNFTs.get(itemId)) {
            case null return "NFT doesn't exist >:(";
            case (?result) result;
        };

        let transferResult = await purchasedNFT.transferOwnership(buyerId);
        if(transferResult == "Success !") {
            //remove current listing
            mapOfListings.delete(itemId);

            //remove current ownership            
            var ownedNFTs : List.List<Principal> = switch (mapOfOwners.get(sellerId)) {
                case null List.nil<Principal>();
                case (?result) result;
            };

            ownedNFTs := List.filter(ownedNFTs, func (listItemId : Principal) : Bool {
                return listItemId != itemId;
            });

            //add new ownership
            addToOwnershipMap(buyerId, itemId);
            return "Success !";

        } else {
            return "Error: Transfer Failed :(";
        };
    };
}